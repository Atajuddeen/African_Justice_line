import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthUserContext, RoleCode } from '@justiceline/contracts';
import * as crypto from 'node:crypto';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import {
  generateTotpSecret,
  hashPassword,
  sha256Hex,
  verifyPassword,
  verifyTotpCode,
} from '../../common/crypto.util';

const SELF_REGISTER_ROLES = new Set<RoleCode>([
  RoleCode.CITIZEN,
  RoleCode.LAWYER,
  RoleCode.LAW_STUDENT,
  RoleCode.LEGAL_RESEARCHER,
  RoleCode.ACADEMIC_RESEARCHER,
]);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly audit: AuditService,
  ) {}

  async register(dto: {
    email?: string;
    phone?: string;
    password: string;
    fullName: string;
    roleCode?: RoleCode;
    countryId?: string;
    divisionId?: string;
    preferredLanguage?: string;
  }) {
    if (!dto.email && !dto.phone) {
      throw new BadRequestException('Either email or phone number is required.');
    }
    if (!dto.password || dto.password.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters long.');
    }

    const targetRole = dto.roleCode || RoleCode.CITIZEN;
    if (!SELF_REGISTER_ROLES.has(targetRole)) {
      throw new BadRequestException(
        'Cannot self-register into an administrative or internal operational role.',
      );
    }

    if (dto.email) {
      const existing = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
      if (existing) throw new ConflictException('An account with this email already exists.');
    }
    if (dto.phone) {
      const existing = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
      if (existing) throw new ConflictException('An account with this phone number already exists.');
    }

    const role = await this.prisma.role.findUnique({ where: { code: targetRole } });
    if (!role) throw new BadRequestException(`Role "${targetRole}" is not configured.`);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email?.toLowerCase() ?? null,
        phone: dto.phone ?? null,
        passwordHash: hashPassword(dto.password),
        preferredLanguage: dto.preferredLanguage || 'en',
        profile: {
          create: {
            fullName: dto.fullName.trim(),
            displayName: dto.fullName.trim(),
            countryId: dto.countryId ?? null,
            divisionId: dto.divisionId ?? null,
          },
        },
        roleAssignments: {
          create: { roleId: role.id, status: 'ACTIVE' },
        },
      },
      include: { profile: true },
    });

    await this.audit.log({
      actorId: user.id,
      actorRoles: [targetRole],
      countryId: dto.countryId ?? null,
      action: 'USER_REGISTERED',
      resourceType: 'USER',
      resourceId: user.id,
    });

    const accessToken = await this.jwtService.signAsync({ sub: user.id, mfaVerified: false });
    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        fullName: user.profile?.fullName,
        roles: [targetRole],
        mfaEnabled: user.mfaEnabled,
      },
    };
  }

  async login(dto: { identifier: string; password: string; totpCode?: string }, ip?: string) {
    const idClean = dto.identifier.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ email: idClean }, { phone: dto.identifier.trim() }] },
      include: {
        profile: true,
        roleAssignments: {
          where: { status: 'ACTIVE' },
          include: {
            role: {
              include: { rolePermissions: { include: { permission: true } } },
            },
          },
        },
        territoryAssignments: {
          where: { status: 'ACTIVE' },
          include: { country: true, division: { include: { levelType: true } } },
        },
      },
    });

    if (!user || !verifyPassword(dto.password, user.passwordHash)) {
      await this.audit.log({
        action: 'LOGIN_FAILED',
        resourceType: 'AUTH',
        outcome: 'DENIED',
        ipAddress: ip,
        metadata: { identifierType: idClean.includes('@') ? 'email' : 'phone' },
      });
      throw new UnauthorizedException('Invalid credentials.');
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is suspended or inactive.');
    }

    let mfaVerified = false;
    if (user.mfaEnabled && user.mfaSecretEncrypted) {
      if (!dto.totpCode) {
        return {
          mfaRequired: true,
          message: 'Multi-factor authentication code required.',
        };
      }
      if (!verifyTotpCode(user.mfaSecretEncrypted, dto.totpCode)) {
        throw new UnauthorizedException('Invalid MFA verification code.');
      }
      mfaVerified = true;
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const roles = user.roleAssignments.map((ra) => ra.role.code as RoleCode);
    const permissions = Array.from(
      new Set(
        user.roleAssignments.flatMap((ra) => ra.role.rolePermissions.map((rp) => rp.permission.code)),
      ),
    );

    const accessToken = await this.jwtService.signAsync({ sub: user.id, mfaVerified });

    await this.audit.log({
      actorId: user.id,
      actorRoles: roles,
      action: 'LOGIN_SUCCESS',
      resourceType: 'AUTH',
      resourceId: user.id,
      ipAddress: ip,
      metadata: { mfaVerified },
    });

    return {
      mfaRequired: false,
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        fullName: user.profile?.fullName || user.email || user.phone,
        preferredLanguage: user.preferredLanguage,
        roles,
        permissions,
        mfaEnabled: user.mfaEnabled,
        mfaRecommended: user.roleAssignments.some((ra) => ra.role.requiresMfa) && !user.mfaEnabled,
        territories: user.territoryAssignments.map((t) => ({
          countryId: t.countryId,
          countryName: t.country.name,
          divisionId: t.divisionId,
          divisionName: t.division?.displayName ?? null,
          scopeLevel: t.scopeLevel,
        })),
      },
    };
  }

  async setupMfa(user: AuthUserContext) {
    const secret = generateTotpSecret();
    await this.prisma.user.update({
      where: { id: user.userId },
      data: { mfaSecretEncrypted: secret },
    });
    const label = encodeURIComponent(user.email || user.phone || user.userId);
    const otpauthUri = `otpauth://totp/JusticeLineAfrica:${label}?secret=${secret}&issuer=JusticeLineAfrica`;
    return {
      secret,
      otpauthUri,
      instructions: 'Scan the URI or enter the secret in your authenticator app, then call /auth/mfa/enable with a 6-digit code.',
    };
  }

  async enableMfa(user: AuthUserContext, totpCode: string) {
    const dbUser = await this.prisma.user.findUnique({ where: { id: user.userId } });
    if (!dbUser?.mfaSecretEncrypted) {
      throw new BadRequestException('Call /auth/mfa/setup first.');
    }
    if (!verifyTotpCode(dbUser.mfaSecretEncrypted, totpCode)) {
      throw new BadRequestException('Invalid 6-digit TOTP code.');
    }
    await this.prisma.user.update({
      where: { id: user.userId },
      data: { mfaEnabled: true },
    });
    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      action: 'MFA_ENABLED',
      resourceType: 'USER',
      resourceId: user.userId,
    });
    return { mfaEnabled: true };
  }

  async requestPasswordReset(identifier: string) {
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ email: identifier.toLowerCase() }, { phone: identifier }] },
    });
    if (!user) {
      return { message: 'If an account matches, password reset instructions have been issued.' };
    }
    const rawToken = crypto.randomBytes(24).toString('hex');
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256Hex(rawToken),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });
    return {
      message: 'If an account matches, password reset instructions have been issued.',
      ...(process.env.NODE_ENV !== 'production' ? { devResetToken: rawToken } : {}),
    };
  }

  async confirmPasswordReset(token: string, newPassword: string) {
    if (!newPassword || newPassword.length < 8) {
      throw new BadRequestException('New password must be at least 8 characters.');
    }
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: sha256Hex(token) },
    });
    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired password reset token.');
    }
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash: hashPassword(newPassword) },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);
    await this.audit.log({
      actorId: record.userId,
      action: 'PASSWORD_RESET_COMPLETED',
      resourceType: 'USER',
      resourceId: record.userId,
    });
    return { message: 'Password updated successfully.' };
  }

  async getMe(user: AuthUserContext) {
    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.userId },
      include: {
        profile: true,
        territoryAssignments: {
          where: { status: 'ACTIVE' },
          include: { country: true, division: { include: { levelType: true } } },
        },
        lawyerProfile: { select: { id: true, lawyerCode: true, verificationStatus: true } },
      },
    });
    return {
      userId: user.userId,
      email: user.email,
      phone: user.phone,
      fullName: dbUser?.profile?.fullName || user.fullName,
      preferredLanguage: dbUser?.preferredLanguage || 'en',
      mfaEnabled: dbUser?.mfaEnabled ?? false,
      roles: user.roles,
      permissions: user.permissions,
      territories: dbUser?.territoryAssignments.map((t) => ({
        countryId: t.countryId,
        countryName: t.country.name,
        divisionId: t.divisionId,
        divisionName: t.division?.displayName ?? null,
        scopeLevel: t.scopeLevel,
      })) ?? [],
      lawyerProfile: dbUser?.lawyerProfile ?? null,
    };
  }
}
