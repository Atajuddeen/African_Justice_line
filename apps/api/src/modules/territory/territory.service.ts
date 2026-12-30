import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthUserContext, RoleCode } from '@justiceline/contracts';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import { TerritoryAccessService } from '../../common/territory.service';

@Injectable()
export class TerritoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly territoryAccess: TerritoryAccessService,
    private readonly audit: AuditService,
  ) {}

  async listCountries(includeInactive = false) {
    return this.prisma.country.findMany({
      where: includeInactive ? {} : { status: { in: ['ACTIVE', 'PILOT'] } },
      include: {
        levelTypes: { orderBy: { levelRank: 'asc' } },
        _count: { select: { divisions: true, clientCases: true, lawyers: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  async createCountry(
    user: AuthUserContext,
    dto: {
      isoCode: string;
      name: string;
      officialName?: string;
      defaultLanguage?: string;
      supportedLanguages?: string[];
      currencyCode?: string;
      phonePrefix?: string;
      status?: string;
      levelTypes?: Array<{ levelRank: number; name: string; pluralName?: string }>;
    },
  ) {
    const country = await this.prisma.country.create({
      data: {
        isoCode: dto.isoCode.toUpperCase(),
        name: dto.name,
        officialName: dto.officialName,
        defaultLanguage: dto.defaultLanguage || 'en',
        supportedLanguages: dto.supportedLanguages || ['en'],
        currencyCode: dto.currencyCode,
        phonePrefix: dto.phonePrefix,
        status: dto.status || 'PILOT',
        levelTypes: dto.levelTypes
          ? { create: dto.levelTypes }
          : {
              create: [
                { levelRank: 1, name: 'State / Province', pluralName: 'States / Provinces' },
                { levelRank: 2, name: 'District / LGA', pluralName: 'Districts / LGAs' },
                { levelRank: 3, name: 'City / Municipality', pluralName: 'Cities / Municipalities' },
              ],
            },
      },
      include: { levelTypes: true },
    });

    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      countryId: country.id,
      action: 'COUNTRY_CREATED',
      resourceType: 'COUNTRY',
      resourceId: country.id,
    });
    return country;
  }

  async updateCountryStatus(user: AuthUserContext, countryId: string, status: string) {
    const updated = await this.prisma.country.update({
      where: { id: countryId },
      data: { status },
    });
    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      countryId,
      action: 'COUNTRY_STATUS_UPDATED',
      resourceType: 'COUNTRY',
      resourceId: countryId,
      metadata: { status },
    });
    return updated;
  }

  async listDivisions(countryId: string, parentDivisionId?: string) {
    return this.prisma.administrativeDivision.findMany({
      where: {
        countryId,
        ...(parentDivisionId !== undefined ? { parentDivisionId: parentDivisionId || null } : {}),
      },
      include: {
        levelType: true,
        parent: { select: { id: true, displayName: true } },
        _count: { select: { children: true, clientCases: true } },
      },
      orderBy: [{ levelType: { levelRank: 'asc' } }, { displayName: 'asc' }],
    });
  }

  async createDivision(
    user: AuthUserContext,
    dto: {
      countryId: string;
      levelTypeId: string;
      parentDivisionId?: string;
      code?: string;
      displayName: string;
      officialName?: string;
    },
  ) {
    await this.territoryAccess.assertCanAccessTerritory(
      user,
      dto.countryId,
      dto.parentDivisionId ?? null,
    );

    const division = await this.prisma.administrativeDivision.create({
      data: {
        countryId: dto.countryId,
        levelTypeId: dto.levelTypeId,
        parentDivisionId: dto.parentDivisionId ?? null,
        code: dto.code,
        displayName: dto.displayName,
        officialName: dto.officialName,
      },
      include: { levelType: true },
    });

    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      countryId: dto.countryId,
      divisionId: division.id,
      action: 'DIVISION_CREATED',
      resourceType: 'ADMINISTRATIVE_DIVISION',
      resourceId: division.id,
    });
    return division;
  }

  async updateDivision(
    user: AuthUserContext,
    divisionId: string,
    dto: { displayName?: string; officialName?: string; status?: string },
  ) {
    const existing = await this.prisma.administrativeDivision.findUnique({ where: { id: divisionId } });
    if (!existing) throw new NotFoundException('Administrative division not found.');
    await this.territoryAccess.assertCanAccessTerritory(user, existing.countryId, existing.id);

    const updated = await this.prisma.administrativeDivision.update({
      where: { id: divisionId },
      data: {
        ...(dto.displayName ? { displayName: dto.displayName } : {}),
        ...(dto.officialName !== undefined ? { officialName: dto.officialName } : {}),
        ...(dto.status ? { status: dto.status } : {}),
      },
    });
    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      countryId: existing.countryId,
      divisionId,
      action: 'DIVISION_UPDATED',
      resourceType: 'ADMINISTRATIVE_DIVISION',
      resourceId: divisionId,
      metadata: dto,
    });
    return updated;
  }

  /**
   * Assign a role and territory to a user with strict anti-privilege-escalation checks.
   * Lower-level administrators CANNOT assign roles with equal or higher authority (lower hierarchyRank).
   */
  async assignRoleAndTerritory(
    actor: AuthUserContext,
    dto: {
      targetUserId: string;
      roleCode: RoleCode;
      countryId: string;
      divisionId?: string | null;
      scopeLevel: 'COUNTRY' | 'STATE' | 'LGA' | 'CITY';
    },
  ) {
    const targetRole = await this.prisma.role.findUnique({ where: { code: dto.roleCode } });
    if (!targetRole) throw new BadRequestException('Invalid role code.');

    const actorRoles = await this.prisma.role.findMany({
      where: { code: { in: actor.roles } },
    });
    const bestActorRank = Math.min(...actorRoles.map((r) => r.hierarchyRank));

    if (!actor.roles.includes(RoleCode.GLOBAL_SUPER_ADMIN) && targetRole.hierarchyRank <= bestActorRank) {
      await this.audit.log({
        actorId: actor.userId,
        actorRoles: actor.roles,
        countryId: dto.countryId,
        action: 'PRIVILEGE_ESCALATION_BLOCKED',
        resourceType: 'ROLE_ASSIGNMENT',
        resourceId: dto.targetUserId,
        outcome: 'DENIED',
        metadata: { attemptedRole: dto.roleCode },
      });
      throw new ForbiddenException(
        'Anti-escalation rule: you cannot assign a role equal to or higher than your own authority.',
      );
    }

    await this.territoryAccess.assertCanAccessTerritory(actor, dto.countryId, dto.divisionId ?? null);

    await this.prisma.userRoleAssignment.upsert({
      where: { userId_roleId: { userId: dto.targetUserId, roleId: targetRole.id } },
      update: { status: 'ACTIVE', assignedById: actor.userId },
      create: {
        userId: dto.targetUserId,
        roleId: targetRole.id,
        assignedById: actor.userId,
      },
    });

    const territory = await this.prisma.territoryAssignment.create({
      data: {
        userId: dto.targetUserId,
        countryId: dto.countryId,
        divisionId: dto.divisionId ?? null,
        scopeLevel: dto.scopeLevel,
        assignedById: actor.userId,
      },
    });

    await this.audit.log({
      actorId: actor.userId,
      actorRoles: actor.roles,
      countryId: dto.countryId,
      divisionId: dto.divisionId ?? null,
      action: 'SUBORDINATE_ADMIN_ASSIGNED',
      resourceType: 'TERRITORY_ASSIGNMENT',
      resourceId: territory.id,
      metadata: { targetUserId: dto.targetUserId, roleCode: dto.roleCode, scopeLevel: dto.scopeLevel },
    });

    return { assignedRole: dto.roleCode, territory };
  }

  async listRoles() {
    return this.prisma.role.findMany({
      orderBy: { hierarchyRank: 'asc' },
      include: { _count: { select: { rolePermissions: true, userAssignments: true } } },
    });
  }

  async listUsersForAdmin(actor: AuthUserContext) {
    const isGlobal = this.territoryAccess.isGlobalAdmin(actor);
    const countryIds = actor.territories.map((t) => t.countryId);

    return this.prisma.user.findMany({
      where: isGlobal
        ? {}
        : {
            OR: [
              { profile: { countryId: { in: countryIds } } },
              { territoryAssignments: { some: { countryId: { in: countryIds } } } },
            ],
          },
      select: {
        id: true,
        email: true,
        phone: true,
        status: true,
        mfaEnabled: true,
        isTestAccount: true,
        profile: { select: { fullName: true, countryId: true } },
        roleAssignments: {
          where: { status: 'ACTIVE' },
          include: { role: { select: { code: true, name: true } } },
        },
        territoryAssignments: {
          where: { status: 'ACTIVE' },
          include: {
            country: { select: { name: true } },
            division: { select: { displayName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async getCountryOnboarding(countryId: string) {
    const checklist = await this.prisma.countryOnboardingChecklist.findUnique({
      where: { countryId },
      include: { country: { select: { id: true, name: true, isoCode: true, status: true } } },
    });
    if (!checklist) {
      return this.prisma.countryOnboardingChecklist.create({
        data: { countryId },
        include: { country: { select: { id: true, name: true, isoCode: true, status: true } } },
      });
    }
    return checklist;
  }

  async updateCountryOnboarding(
    actor: AuthUserContext,
    countryId: string,
    dto: {
      legalSourcesVerified?: boolean;
      serviceDirectoriesVerified?: boolean;
      childProtectionOrgsVerified?: boolean;
      emergencyContactsVerified?: boolean;
      languagesValidated?: boolean;
      privacyRequirementsReviewed?: boolean;
      privacyNotes?: string;
      operationalApproved?: boolean;
    },
  ) {
    const current = await this.getCountryOnboarding(countryId);
    const merged = {
      legalSourcesVerified: dto.legalSourcesVerified ?? current.legalSourcesVerified,
      serviceDirectoriesVerified: dto.serviceDirectoriesVerified ?? current.serviceDirectoriesVerified,
      childProtectionOrgsVerified: dto.childProtectionOrgsVerified ?? current.childProtectionOrgsVerified,
      emergencyContactsVerified: dto.emergencyContactsVerified ?? current.emergencyContactsVerified,
      languagesValidated: dto.languagesValidated ?? current.languagesValidated,
      privacyRequirementsReviewed: dto.privacyRequirementsReviewed ?? current.privacyRequirementsReviewed,
    };

    if (dto.operationalApproved === true) {
      const allReady = Object.values(merged).every(Boolean);
      if (!allReady) {
        throw new BadRequestException(
          'Country onboarding gate: cannot mark country operational until legal sources, service directories, child-protection organisations, emergency contacts, languages, and privacy requirements are all verified.',
        );
      }
    }

    const updated = await this.prisma.countryOnboardingChecklist.update({
      where: { countryId },
      data: {
        ...merged,
        ...(dto.privacyNotes !== undefined ? { privacyNotes: dto.privacyNotes } : {}),
        ...(dto.operationalApproved !== undefined
          ? {
              operationalApproved: dto.operationalApproved,
              approvedById: dto.operationalApproved ? actor.userId : null,
              approvedAt: dto.operationalApproved ? new Date() : null,
            }
          : {}),
      },
    });

    await this.audit.log({
      actorId: actor.userId,
      actorRoles: actor.roles,
      countryId,
      action: 'COUNTRY_ONBOARDING_UPDATED',
      resourceType: 'COUNTRY_ONBOARDING',
      resourceId: updated.id,
      metadata: { operationalApproved: updated.operationalApproved },
    });

    return updated;
  }
}
