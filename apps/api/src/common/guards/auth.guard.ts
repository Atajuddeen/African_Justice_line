import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AuthUserContext, PermissionCode, RoleCode } from '@justiceline/contracts';
import { PrismaService } from '../prisma.service';
import { AuditService } from '../audit.service';

export const IS_PUBLIC_KEY = 'isPublic';
export const PERMISSIONS_KEY = 'requiredPermissions';
export const ROLES_KEY = 'requiredRoles';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const RequirePermissions = (...permissions: PermissionCode[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
export const RequireRoles = (...roles: RoleCode[]) => SetMetadata(ROLES_KEY, roles);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUserContext => {
    const req = ctx.switchToHttp().getRequest();
    return req.user as AuthUserContext;
  },
);

@Injectable()
export class JwtRbacGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest();
    const authHeader: string | undefined = req.headers?.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authentication required (Bearer token missing).');
    }

    const token = authHeader.slice(7).trim();
    let payload: { sub: string; mfaVerified?: boolean };
    try {
      payload = await this.jwtService.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired authentication token.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        profile: true,
        roleAssignments: {
          where: { status: 'ACTIVE' },
          include: {
            role: {
              include: {
                rolePermissions: { include: { permission: true } },
              },
            },
          },
        },
        territoryAssignments: {
          where: { status: 'ACTIVE' },
          include: { division: { include: { levelType: true } } },
        },
      },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is inactive or not found.');
    }

    const roles = user.roleAssignments.map((ra) => ra.role.code as RoleCode);
    const permSet = new Set<PermissionCode>();
    for (const ra of user.roleAssignments) {
      for (const rp of ra.role.rolePermissions) {
        permSet.add(rp.permission.code as PermissionCode);
      }
    }

    const authUser: AuthUserContext = {
      userId: user.id,
      email: user.email,
      phone: user.phone,
      fullName: user.profile?.fullName || user.email || user.phone || 'User',
      roles,
      permissions: Array.from(permSet),
      mfaVerified: Boolean(payload.mfaVerified),
      territories: user.territoryAssignments.map((t) => ({
        countryId: t.countryId,
        divisionId: t.divisionId,
        levelRank: t.division?.levelType?.levelRank ?? 0,
      })),
    };
    req.user = authUser;

    const requiredRoles = this.reflector.getAllAndOverride<RoleCode[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (requiredRoles && requiredRoles.length > 0) {
      const hasRole = requiredRoles.some((r) => roles.includes(r));
      if (!hasRole) {
        await this.audit.log({
          actorId: user.id,
          actorRoles: roles,
          action: 'RBAC_ROLE_DENIED',
          resourceType: 'ENDPOINT',
          resourceId: `${req.method} ${req.url}`,
          outcome: 'DENIED',
          ipAddress: req.ip,
        });
        throw new ForbiddenException('Insufficient role privileges for this operation.');
      }
    }

    const requiredPermissions = this.reflector.getAllAndOverride<PermissionCode[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (requiredPermissions && requiredPermissions.length > 0) {
      const hasAll = requiredPermissions.every((p) => permSet.has(p));
      if (!hasAll) {
        await this.audit.log({
          actorId: user.id,
          actorRoles: roles,
          action: 'RBAC_PERMISSION_DENIED',
          resourceType: 'ENDPOINT',
          resourceId: `${req.method} ${req.url}`,
          outcome: 'DENIED',
          ipAddress: req.ip,
          metadata: { requiredPermissions },
        });
        throw new ForbiddenException(
          `Access denied: missing required permission (${requiredPermissions.join(', ')}).`,
        );
      }
    }

    return true;
  }
}
