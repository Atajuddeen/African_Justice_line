import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthUserContext, CaseStatus, RoleCode } from '@justiceline/contracts';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';

@Injectable()
export class LawyersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async generateLawyerCode(): Promise<string> {
    const count = await this.prisma.lawyer.count();
    return `JL-LAW-${String(count + 1).padStart(6, '0')}`;
  }

  async apply(
    user: AuthUserContext,
    dto: {
      countryId: string;
      divisionId?: string;
      fullLegalName: string;
      nationality: string;
      qualificationCountry: string;
      regulatorName: string;
      registrationNumber: string;
      yearsOfExperience?: number;
      practiceJurisdictions?: string[];
      feeStructureNotes?: string;
      specialisations?: string[];
      languages?: string[];
      serviceTypes?: Array<{ serviceType: string; feeDetails?: string }>;
    },
  ) {
    const existing = await this.prisma.lawyer.findUnique({ where: { userId: user.userId } });
    if (existing) throw new BadRequestException('You already have a lawyer profile/application.');

    const lawyerCode = await this.generateLawyerCode();
    const lawyer = await this.prisma.lawyer.create({
      data: {
        lawyerCode,
        userId: user.userId,
        countryId: dto.countryId,
        divisionId: dto.divisionId ?? null,
        fullLegalName: dto.fullLegalName,
        nationality: dto.nationality,
        qualificationCountry: dto.qualificationCountry,
        regulatorName: dto.regulatorName,
        registrationNumber: dto.registrationNumber,
        yearsOfExperience: dto.yearsOfExperience ?? 0,
        practiceJurisdictions: dto.practiceJurisdictions ?? [],
        // Foreign-qualified lawyers are NEVER marked authorised for local practice without verification evidence
        localPracticeAuthorised: false,
        feeStructureNotes: dto.feeStructureNotes,
        verificationStatus: 'PENDING',
        specialisations: dto.specialisations?.length
          ? { create: dto.specialisations.map((a) => ({ areaOfLaw: a })) }
          : undefined,
        languages: dto.languages?.length
          ? { create: dto.languages.map((l) => ({ languageCode: l })) }
          : undefined,
        serviceTypes: dto.serviceTypes?.length
          ? { create: dto.serviceTypes }
          : undefined,
        availability: { create: [{ isAcceptingCases: true, maxActiveCases: 5, currentLoad: 0 }] },
      },
      include: { specialisations: true, languages: true, serviceTypes: true },
    });

    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      countryId: dto.countryId,
      action: 'LAWYER_APPLICATION_SUBMITTED',
      resourceType: 'LAWYER',
      resourceId: lawyer.id,
      metadata: { lawyerCode },
    });

    return lawyer;
  }

  async verifyLawyer(
    verifier: AuthUserContext,
    lawyerId: string,
    dto: {
      identityVerified: boolean;
      qualificationsVerified: boolean;
      registrationVerified: boolean;
      practisingStatusVerified: boolean;
      practiceRightsVerified: boolean;
      localPracticeAuthorised?: boolean;
      decision: 'VERIFIED' | 'REJECTED' | 'MORE_INFO_REQUIRED' | 'RESTRICTED';
      notes?: string;
    },
  ) {
    const lawyer = await this.prisma.lawyer.findUnique({ where: { id: lawyerId } });
    if (!lawyer) throw new NotFoundException('Lawyer profile not found.');

    const verification = await this.prisma.lawyerVerification.create({
      data: {
        lawyerId,
        verifierId: verifier.userId,
        identityVerified: dto.identityVerified,
        qualificationsVerified: dto.qualificationsVerified,
        registrationVerified: dto.registrationVerified,
        practisingStatusVerified: dto.practisingStatusVerified,
        practiceRightsVerified: dto.practiceRightsVerified,
        decision: dto.decision,
        notes: dto.notes,
      },
    });

    const updated = await this.prisma.lawyer.update({
      where: { id: lawyerId },
      data: {
        verificationStatus: dto.decision,
        practisingStatus: dto.decision === 'VERIFIED' ? 'ACTIVE_VERIFIED' : lawyer.practisingStatus,
        localPracticeAuthorised:
          dto.decision === 'VERIFIED' && Boolean(dto.localPracticeAuthorised) && dto.practiceRightsVerified,
      },
    });

    await this.audit.log({
      actorId: verifier.userId,
      actorRoles: verifier.roles,
      countryId: lawyer.countryId,
      action: `LAWYER_VERIFICATION_${dto.decision}`,
      resourceType: 'LAWYER',
      resourceId: lawyerId,
    });

    return { verification, lawyer: updated };
  }

  /**
   * Public directory — never exposes private telephone numbers; never ranks by paid promotion.
   */
  async listDirectory(query: {
    countryId?: string;
    divisionId?: string;
    areaOfLaw?: string;
    language?: string;
    serviceType?: string;
    includePending?: boolean;
  }) {
    return this.prisma.lawyer.findMany({
      where: {
        ...(query.includePending ? {} : { verificationStatus: 'VERIFIED', referralRestricted: false }),
        ...(query.countryId ? { countryId: query.countryId } : {}),
        ...(query.divisionId ? { divisionId: query.divisionId } : {}),
        ...(query.areaOfLaw
          ? { specialisations: { some: { areaOfLaw: { contains: query.areaOfLaw, mode: 'insensitive' } } } }
          : {}),
        ...(query.language ? { languages: { some: { languageCode: query.language } } } : {}),
        ...(query.serviceType ? { serviceTypes: { some: { serviceType: query.serviceType } } } : {}),
      },
      select: {
        id: true,
        lawyerCode: true,
        fullLegalName: true,
        nationality: true,
        qualificationCountry: true,
        regulatorName: true,
        yearsOfExperience: true,
        practiceJurisdictions: true,
        localPracticeAuthorised: true,
        feeStructureNotes: true,
        verificationStatus: true,
        isTestRecord: true,
        country: { select: { id: true, name: true, isoCode: true } },
        division: { select: { id: true, displayName: true } },
        specialisations: true,
        languages: true,
        serviceTypes: true,
        availability: true,
      },
      orderBy: [{ yearsOfExperience: 'desc' }, { fullLegalName: 'asc' }],
    });
  }

  /**
   * Hierarchical Lawyer Matching: Local area → State/Province → Country → International specialist
   */
  async matchLawyersForCase(caseId: string) {
    const clientCase = await this.prisma.clientCase.findUnique({
      where: { id: caseId },
      include: { division: true },
    });
    if (!clientCase) throw new NotFoundException('Case not found.');

    const baseWhere = {
      verificationStatus: 'VERIFIED',
      referralRestricted: false,
      availability: { some: { isAcceptingCases: true } },
    };

    const local = clientCase.divisionId
      ? await this.prisma.lawyer.findMany({
          where: { ...baseWhere, countryId: clientCase.countryId, divisionId: clientCase.divisionId },
          include: { specialisations: true, languages: true, serviceTypes: true },
        })
      : [];

    const state = clientCase.division?.parentDivisionId
      ? await this.prisma.lawyer.findMany({
          where: {
            ...baseWhere,
            countryId: clientCase.countryId,
            division: { OR: [{ id: clientCase.division.parentDivisionId }, { parentDivisionId: clientCase.division.parentDivisionId }] },
            id: { notIn: local.map((l) => l.id) },
          },
          include: { specialisations: true, languages: true, serviceTypes: true },
        })
      : [];

    const country = await this.prisma.lawyer.findMany({
      where: {
        ...baseWhere,
        countryId: clientCase.countryId,
        id: { notIn: [...local, ...state].map((l) => l.id) },
      },
      include: { specialisations: true, languages: true, serviceTypes: true },
      take: 10,
    });

    const international = await this.prisma.lawyer.findMany({
      where: {
        ...baseWhere,
        countryId: { not: clientCase.countryId },
        serviceTypes: { some: { serviceType: { in: ['INTERNATIONAL_SPECIALIST', 'CROSS_BORDER'] } } },
      },
      include: { specialisations: true, languages: true, serviceTypes: true },
      take: 5,
    });

    return {
      caseReference: clientCase.caseReference,
      matchingSequence: ['LOCAL', 'STATE', 'COUNTRY', 'INTERNATIONAL'],
      tiers: { local, state, country, international },
    };
  }

  async createReferral(
    user: AuthUserContext,
    dto: {
      caseId: string;
      lawyerId: string;
      matchLevel: 'LOCAL' | 'STATE' | 'COUNTRY' | 'INTERNATIONAL';
      serviceType: string;
      feeDisclosureText: string;
    },
  ) {
    // Obtain client consent BEFORE sharing client information
    const consent = await this.prisma.caseConsent.findFirst({
      where: {
        caseId: dto.caseId,
        consentType: 'LAWYER_REFERRAL_SHARING',
        granted: true,
        revokedAt: null,
      },
    });
    if (!consent) {
      throw new BadRequestException(
        'Consent required: record explicit client LAWYER_REFERRAL_SHARING consent before creating a referral.',
      );
    }

    const lawyer = await this.prisma.lawyer.findUnique({ where: { id: dto.lawyerId } });
    if (!lawyer || lawyer.verificationStatus !== 'VERIFIED' || lawyer.referralRestricted) {
      throw new BadRequestException('Selected lawyer is not eligible for referrals.');
    }

    const referral = await this.prisma.lawyerReferral.create({
      data: {
        caseId: dto.caseId,
        lawyerId: dto.lawyerId,
        referredById: user.userId,
        matchLevel: dto.matchLevel,
        serviceType: dto.serviceType,
        clientConsentId: consent.id,
        feeDisclosureText: dto.feeDisclosureText,
        status: 'PENDING_LAWYER_RESPONSE',
      },
    });

    await this.prisma.clientCase.update({
      where: { id: dto.caseId },
      data: { status: CaseStatus.REFERRED },
    });

    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      action: 'LAWYER_REFERRAL_CREATED',
      resourceType: 'LAWYER_REFERRAL',
      resourceId: referral.id,
      metadata: { caseId: dto.caseId, lawyerId: dto.lawyerId },
    });

    return referral;
  }

  async respondToReferral(
    user: AuthUserContext,
    referralId: string,
    dto: { decision: 'ACCEPTED' | 'DECLINED' | 'CONFLICT_OF_INTEREST'; notes?: string },
  ) {
    const referral = await this.prisma.lawyerReferral.findUnique({
      where: { id: referralId },
      include: { lawyer: true },
    });
    if (!referral) throw new NotFoundException('Referral not found.');
    if (referral.lawyer.userId !== user.userId && !user.roles.includes(RoleCode.GLOBAL_SUPER_ADMIN)) {
      throw new ForbiddenException('Only the referred lawyer may respond to this referral.');
    }

    const response = await this.prisma.referralResponse.create({
      data: { referralId, decision: dto.decision, notes: dto.notes },
    });

    const newStatus = dto.decision === 'ACCEPTED' ? 'ACCEPTED' : 'DECLINED';
    await this.prisma.lawyerReferral.update({
      where: { id: referralId },
      data: { status: newStatus, conflictChecked: true },
    });

    if (dto.decision === 'ACCEPTED') {
      await this.prisma.caseParticipant.upsert({
        where: {
          caseId_userId_participantRole: {
            caseId: referral.caseId,
            userId: referral.lawyer.userId,
            participantRole: 'ASSIGNED_LAWYER',
          },
        },
        update: { active: true },
        create: {
          caseId: referral.caseId,
          userId: referral.lawyer.userId,
          participantRole: 'ASSIGNED_LAWYER',
          grantedById: user.userId,
        },
      });
      await this.prisma.clientCase.update({
        where: { id: referral.caseId },
        data: { status: CaseStatus.LAWYER_ACCEPTED },
      });
    }

    return { response, referralStatus: newStatus };
  }

  async submitReview(
    user: AuthUserContext,
    lawyerId: string,
    dto: {
      caseId?: string;
      contactRating: number;
      respectRating: number;
      communicationRating: number;
      reliabilityRating: number;
      deliveryRating: number;
      overallRating: number;
      comment?: string;
    },
  ) {
    return this.prisma.lawyerReview.create({
      data: {
        lawyerId,
        caseId: dto.caseId ?? null,
        clientId: user.userId,
        contactRating: dto.contactRating,
        respectRating: dto.respectRating,
        communicationRating: dto.communicationRating,
        reliabilityRating: dto.reliabilityRating,
        deliveryRating: dto.deliveryRating,
        overallRating: dto.overallRating,
        comment: dto.comment,
        isPublished: false,
      },
    });
  }

  async submitComplaint(
    user: AuthUserContext,
    lawyerId: string,
    dto: { caseId?: string; category: string; description: string; evidenceNotes?: string },
  ) {
    // Unreviewed allegations are NEVER published publicly
    const complaint = await this.prisma.lawyerComplaint.create({
      data: {
        lawyerId,
        caseId: dto.caseId ?? null,
        complainantId: user.userId,
        category: dto.category,
        description: dto.description,
        evidenceNotes: dto.evidenceNotes,
        status: 'SUBMITTED',
        isPublic: false,
      },
    });

    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      action: 'LAWYER_COMPLAINT_SUBMITTED',
      resourceType: 'LAWYER_COMPLAINT',
      resourceId: complaint.id,
    });
    return complaint;
  }

  async reviewComplaint(
    reviewer: AuthUserContext,
    complaintId: string,
    dto: {
      finding: 'UNSUBSTANTIATED' | 'SUBSTANTIATED_WARNING' | 'REFERRAL_RESTRICTED' | 'ESCALATED_REGULATOR';
      restrictReferrals: boolean;
      rationale: string;
      isAppealDecision?: boolean;
    },
  ) {
    const complaint = await this.prisma.lawyerComplaint.findUnique({ where: { id: complaintId } });
    if (!complaint) throw new NotFoundException('Complaint not found.');

    const review = await this.prisma.complaintReview.create({
      data: {
        complaintId,
        reviewerId: reviewer.userId,
        finding: dto.finding,
        restrictReferrals: dto.restrictReferrals,
        rationale: dto.rationale,
        isAppealDecision: Boolean(dto.isAppealDecision),
      },
    });

    await this.prisma.lawyerComplaint.update({
      where: { id: complaintId },
      data: { status: 'RESOLVED' },
    });

    if (dto.restrictReferrals) {
      await this.prisma.lawyer.update({
        where: { id: complaint.lawyerId },
        data: { referralRestricted: true },
      });
    }

    await this.audit.log({
      actorId: reviewer.userId,
      actorRoles: reviewer.roles,
      action: 'LAWYER_COMPLAINT_REVIEWED',
      resourceType: 'LAWYER_COMPLAINT',
      resourceId: complaintId,
      metadata: { finding: dto.finding, restrictReferrals: dto.restrictReferrals },
    });

    return review;
  }

  async listReferralsForUser(user: AuthUserContext) {
    const lawyer = await this.prisma.lawyer.findUnique({ where: { userId: user.userId } });
    if (lawyer) {
      return this.prisma.lawyerReferral.findMany({
        where: { lawyerId: lawyer.id },
        include: {
          clientCase: { select: { id: true, caseReference: true, title: true, caseType: true, status: true } },
          responses: true,
        },
        orderBy: { createdAt: 'desc' },
      });
    }
    return this.prisma.lawyerReferral.findMany({
      where: { clientCase: { clientId: user.userId } },
      include: {
        lawyer: { select: { id: true, lawyerCode: true, fullLegalName: true } },
        responses: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
