import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthUserContext, RoleCode } from '@justiceline/contracts';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';

const VALID_TRIAGE_LEVELS = new Set([
  'GENERAL_INFO',
  'NON_URGENT_CONCERN',
  'SERIOUS_SAFEGUARDING',
  'IMMEDIATE_DANGER',
]);

@Injectable()
export class ChildProtectionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private isSafeguardingAuthorised(user: AuthUserContext): boolean {
    return (
      user.roles.includes(RoleCode.SAFEGUARDING_OFFICER) ||
      user.roles.includes(RoleCode.GLOBAL_SUPER_ADMIN)
    );
  }

  getPublicResources() {
    return {
      moduleName: 'JusticeLine Child Protection & Safe Referral System',
      emergencyWarning:
        'IMPORTANT EMERGENCY NOTICE: JusticeLine Africa is NOT an emergency response service. If a child is in immediate physical danger, call local emergency services (e.g., 112 in Nigeria) or contact a trusted adult / child protection desk immediately.',
      aiBoundaryNotice:
        'JusticeLine AI never investigates child abuse allegations, never determines guilt, never confronts alleged perpetrators, and never makes final safeguarding decisions. Serious concerns are escalated to trained human Safeguarding Officers.',
      confidentialityNotice:
        'We minimise collected data and protect safeguarding records under strict access controls. However, absolute confidentiality cannot be promised where an applicable safeguarding obligation requires human protective intervention.',
      ageAppropriateGuides: [
        {
          id: 'child-rights-basics',
          audience: 'Children & Youth (Ages 10–17)',
          title: 'Your Right to Be Safe and Heard',
          summary:
            'Every child has the right to be safe from violence, abuse, neglect, and exploitation, the right to education, and the right to ask a trusted adult or verified protection officer for help.',
        },
        {
          id: 'digital-safety',
          audience: 'Youth, Parents & Guardians',
          title: 'Digital Safety & Online Protection',
          summary:
            'Never share private photos, home addresses, school schedules, or passwords with strangers online. If someone threatens, bullies, or pressures you online, save screenshots safely and speak to a trusted adult or report through our safe pathway.',
        },
        {
          id: 'trusted-adult-pathway',
          audience: 'Parents, Guardians & Trusted Adults',
          title: 'How to Support a Child Safely',
          summary:
            'Listen calmly without blame, protect the child’s privacy, do not confront a suspected perpetrator in a way that increases danger, and connect with a verified child-protection organisation or safeguarding officer.',
        },
      ],
    };
  }

  async createSafeReport(
    user: AuthUserContext,
    dto: {
      countryId: string;
      divisionId?: string;
      jurisdictionLabel?: string;
      triageLevel: string;
      reporterType?: string;
      ageBracket?: string;
      category: string;
      summary: string;
      incidentPeriod?: string;
      consentBasis?: string;
      emergencyWarningAcknowledged?: boolean;
      isTestRecord?: boolean;
    },
  ) {
    if (!VALID_TRIAGE_LEVELS.has(dto.triageLevel)) {
      throw new BadRequestException(
        'Invalid triageLevel. Must be GENERAL_INFO, NON_URGENT_CONCERN, SERIOUS_SAFEGUARDING, or IMMEDIATE_DANGER.',
      );
    }

    const country = await this.prisma.country.findUnique({ where: { id: dto.countryId } });
    const iso = country?.isoCode || 'XX';
    const year = new Date().getFullYear();
    const count = await this.prisma.childProtectionCase.count({ where: { countryId: dto.countryId } });
    const safeguardingReference = `JL-CP-${iso}-${year}-${String(count + 1).padStart(6, '0')}`;

    const needsEscalation =
      dto.triageLevel === 'SERIOUS_SAFEGUARDING' || dto.triageLevel === 'IMMEDIATE_DANGER';

    const created = await this.prisma.childProtectionCase.create({
      data: {
        safeguardingReference,
        reporterUserId: user.userId,
        countryId: dto.countryId,
        divisionId: dto.divisionId ?? null,
        jurisdictionLabel: dto.jurisdictionLabel,
        triageLevel: dto.triageLevel,
        reporterType: dto.reporterType || 'TRUSTED_ADULT',
        ageBracket: dto.ageBracket || 'UNSPECIFIED',
        category: dto.category,
        summary: dto.summary,
        incidentPeriod: dto.incidentPeriod,
        dataClassification: 'HIGHLY_SENSITIVE_SAFEGUARDING',
        emergencyWarningAcknowledged: dto.emergencyWarningAcknowledged ?? true,
        consentBasis: dto.consentBasis || 'USER_CONSENT',
        requiresHumanEscalation: needsEscalation,
        humanEscalatedAt: needsEscalation ? new Date() : null,
        resolutionStatus: needsEscalation ? 'HUMAN_REVIEW' : 'OPEN',
        retentionDeleteAfter: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        isTestRecord: Boolean(dto.isTestRecord),
        events: {
          create: {
            actorId: user.userId,
            eventType: needsEscalation ? 'AUTO_ESCALATED_TO_HUMAN_SAFEGUARDING' : 'REPORT_CREATED',
            notes: needsEscalation
              ? `Report classified as ${dto.triageLevel}; queued immediately for human Safeguarding Officer review.`
              : `Child protection report created (${dto.triageLevel}).`,
          },
        },
      },
      include: { events: true },
    });

    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      countryId: dto.countryId,
      action: 'CHILD_PROTECTION_CASE_CREATED',
      resourceType: 'CHILD_PROTECTION_CASE',
      resourceId: created.id,
      // NEVER log child summary or identifying details in audit metadata
      metadata: {
        safeguardingReference,
        triageLevel: dto.triageLevel,
        requiresHumanEscalation: needsEscalation,
      },
    });

    return {
      ...created,
      emergencyGuidance:
        dto.triageLevel === 'IMMEDIATE_DANGER'
          ? 'IMMEDIATE DANGER DETECTED: Contact local emergency services (e.g., 112 in Nigeria) immediately. A human Safeguarding Officer escalation timestamp has been recorded.'
          : 'Your report is stored under HIGHLY_SENSITIVE_SAFEGUARDING access controls and is never visible on public dashboards.',
    };
  }

  /**
   * Strict Safeguarding Access Control:
   * ONLY the original reporter, SAFEGUARDING_OFFICER, or GLOBAL_SUPER_ADMIN may read a child-protection case.
   * Country Admins, State Admins, other Citizens, and unassigned Lawyers are HARD DENIED (403).
   */
  async getCaseById(user: AuthUserContext, id: string, ipAddress?: string) {
    const record = await this.prisma.childProtectionCase.findUnique({
      where: { id },
      include: {
        country: { select: { id: true, name: true, isoCode: true } },
        referralOrganisation: {
          select: { id: true, name: true, serviceCategory: true, verificationStatus: true },
        },
        events: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!record) throw new NotFoundException('Child protection record not found.');

    const allowed =
      record.reporterUserId === user.userId || this.isSafeguardingAuthorised(user);

    await this.prisma.childSafeguardingAccessLog.create({
      data: {
        childCaseId: id,
        userId: user.userId,
        action: 'VIEW_CHILD_CASE',
        outcome: allowed ? 'ALLOWED' : 'DENIED',
        ipAddress: ipAddress ?? null,
      },
    });

    if (!allowed) {
      await this.audit.log({
        actorId: user.userId,
        actorRoles: user.roles,
        countryId: record.countryId,
        action: 'CHILD_SAFEGUARDING_ACCESS_DENIED',
        resourceType: 'CHILD_PROTECTION_CASE',
        resourceId: id,
        outcome: 'DENIED',
        ipAddress,
      });
      throw new ForbiddenException(
        'Safeguarding access denied: child-protection records are restricted strictly to authorised Safeguarding Officers and the reporter.',
      );
    }

    return record;
  }

  async listCases(user: AuthUserContext) {
    if (this.isSafeguardingAuthorised(user)) {
      return this.prisma.childProtectionCase.findMany({
        include: {
          country: { select: { name: true, isoCode: true } },
          referralOrganisation: { select: { id: true, name: true, verificationStatus: true } },
        },
        orderBy: [{ requiresHumanEscalation: 'desc' }, { createdAt: 'desc' }],
        take: 100,
      });
    }
    return this.prisma.childProtectionCase.findMany({
      where: { reporterUserId: user.userId },
      include: {
        country: { select: { name: true, isoCode: true } },
        referralOrganisation: { select: { id: true, name: true, verificationStatus: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async referToOrganisation(
    officer: AuthUserContext,
    caseId: string,
    dto: { referralOrganisationId: string; notes?: string },
  ) {
    if (!this.isSafeguardingAuthorised(officer)) {
      throw new ForbiddenException('Only authorised Safeguarding Officers may refer child-protection cases.');
    }

    const org = await this.prisma.referralOrganisation.findUnique({
      where: { id: dto.referralOrganisationId },
    });
    if (!org || org.verificationStatus !== 'VERIFIED') {
      throw new BadRequestException(
        'Safe referral policy: child-protection cases may ONLY be referred to VERIFIED organisations.',
      );
    }

    const updated = await this.prisma.childProtectionCase.update({
      where: { id: caseId },
      data: {
        assignedSafeguardingOfficerId: officer.userId,
        referralOrganisationId: org.id,
        referralStatus: 'PENDING_ORG',
        resolutionStatus: 'REFERRED',
        events: {
          create: {
            actorId: officer.userId,
            eventType: 'REFERRED_TO_VERIFIED_ORG',
            notes: dto.notes || `Referred to verified organisation: ${org.name}`,
          },
        },
      },
      include: { referralOrganisation: true, events: true },
    });

    await this.audit.log({
      actorId: officer.userId,
      actorRoles: officer.roles,
      countryId: updated.countryId,
      action: 'CHILD_CASE_REFERRED',
      resourceType: 'CHILD_PROTECTION_CASE',
      resourceId: caseId,
      metadata: { referralOrganisationId: org.id },
    });

    return updated;
  }

  async updateFollowUp(
    officer: AuthUserContext,
    caseId: string,
    dto: { followUpStatus?: string; resolutionStatus?: string; notes?: string },
  ) {
    if (!this.isSafeguardingAuthorised(officer)) {
      throw new ForbiddenException('Only authorised Safeguarding Officers may update safeguarding follow-ups.');
    }

    const updated = await this.prisma.childProtectionCase.update({
      where: { id: caseId },
      data: {
        assignedSafeguardingOfficerId: officer.userId,
        ...(dto.followUpStatus ? { followUpStatus: dto.followUpStatus } : {}),
        ...(dto.resolutionStatus ? { resolutionStatus: dto.resolutionStatus } : {}),
        events: {
          create: {
            actorId: officer.userId,
            eventType: 'FOLLOW_UP_UPDATED',
            notes:
              dto.notes ||
              `Follow-up=${dto.followUpStatus || 'unchanged'}, Resolution=${dto.resolutionStatus || 'unchanged'}`,
          },
        },
      },
      include: { events: true },
    });

    await this.audit.log({
      actorId: officer.userId,
      actorRoles: officer.roles,
      countryId: updated.countryId,
      action: 'CHILD_CASE_FOLLOW_UP_UPDATED',
      resourceType: 'CHILD_PROTECTION_CASE',
      resourceId: caseId,
      metadata: { followUpStatus: updated.followUpStatus, resolutionStatus: updated.resolutionStatus },
    });

    return updated;
  }
}
