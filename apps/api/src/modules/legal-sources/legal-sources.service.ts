import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthUserContext, LegalSourceStatus, RoleCode } from '@justiceline/contracts';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import { TerritoryAccessService } from '../../common/territory.service';
import { sha256Hex } from '../../common/crypto.util';

@Injectable()
export class LegalSourcesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly territoryAccess: TerritoryAccessService,
  ) {}

  async submitSource(
    user: AuthUserContext,
    dto: {
      countryId: string;
      divisionId?: string;
      jurisdictionLabel: string;
      title: string;
      shortCitation?: string;
      instrumentType: string;
      issuingAuthority: string;
      sourceUrl?: string;
      gazetteDetails?: string;
      enactmentDate?: string;
      publicationDate?: string;
      commencementDate?: string;
      effectiveDate?: string;
      highImpact?: boolean;
      isTestData?: boolean;
      fullText?: string;
      sections?: Array<{ sectionNumber: string; heading?: string; bodyText: string; subjectTags?: string[] }>;
    },
  ) {
    await this.territoryAccess.assertCanAccessTerritory(user, dto.countryId, dto.divisionId ?? null);

    // Uploading or submitting a source NEVER automatically publishes it as verified law.
    const source = await this.prisma.legalSource.create({
      data: {
        countryId: dto.countryId,
        divisionId: dto.divisionId ?? null,
        jurisdictionLabel: dto.jurisdictionLabel,
        title: dto.title,
        shortCitation: dto.shortCitation,
        instrumentType: dto.instrumentType,
        issuingAuthority: dto.issuingAuthority,
        sourceUrl: dto.sourceUrl,
        gazetteDetails: dto.gazetteDetails,
        enactmentDate: dto.enactmentDate ? new Date(dto.enactmentDate) : null,
        publicationDate: dto.publicationDate ? new Date(dto.publicationDate) : null,
        commencementDate: dto.commencementDate ? new Date(dto.commencementDate) : null,
        effectiveDate: dto.effectiveDate ? new Date(dto.effectiveDate) : null,
        highImpact: Boolean(dto.highImpact),
        isTestData: Boolean(dto.isTestData),
        status: LegalSourceStatus.SUBMITTED,
        submittedById: user.userId,
        versions: {
          create: {
            versionNumber: 1,
            isCurrent: true,
            fullText: dto.fullText ?? null,
            checksumSha256: dto.fullText ? sha256Hex(dto.fullText) : null,
            changeSummary: 'Initial submission awaiting authentication and independent review.',
            sections: dto.sections?.length
              ? {
                  create: dto.sections.map((s, idx) => ({
                    sectionNumber: s.sectionNumber,
                    heading: s.heading,
                    bodyText: s.bodyText,
                    subjectTags: s.subjectTags ?? [],
                    orderIndex: idx + 1,
                  })),
                }
              : undefined,
          },
        },
      },
      include: { versions: { include: { sections: true } } },
    });

    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      countryId: dto.countryId,
      divisionId: dto.divisionId ?? null,
      action: 'LEGAL_SOURCE_SUBMITTED',
      resourceType: 'LEGAL_SOURCE',
      resourceId: source.id,
      metadata: { highImpact: source.highImpact, isTestData: source.isTestData },
    });

    return source;
  }

  /**
   * 13-stage verification workflow:
   * 1. RESEARCH_REVIEW (Legal Research Officer checks official source, commencement, amendments, repeals, court treatment)
   * 2. INDEPENDENT_APPROVAL (Independent Legal Review Officer — cannot be submitter; Country Admin cannot bypass!)
   * 3. SECOND_APPROVAL (Required for highImpact sources — must be a different Legal Review Officer or Global Super Admin)
   */
  async recordReview(
    user: AuthUserContext,
    sourceId: string,
    dto: {
      reviewStage: 'RESEARCH_REVIEW' | 'INDEPENDENT_APPROVAL' | 'SECOND_APPROVAL' | 'RE_VERIFICATION';
      decision: 'APPROVED' | 'REJECTED' | 'CHANGES_REQUESTED';
      checklist?: {
        officialSourceChecked?: boolean;
        commencementChecked?: boolean;
        amendmentsChecked?: boolean;
        repealChecked?: boolean;
        courtTreatmentChecked?: boolean;
      };
      notes?: string;
    },
  ) {
    const source = await this.prisma.legalSource.findUnique({
      where: { id: sourceId },
      include: { reviews: true },
    });
    if (!source) throw new NotFoundException('Legal source not found.');

    // Country Administrators MUST NOT bypass mandatory independent legal-source approval
    if (
      dto.reviewStage === 'INDEPENDENT_APPROVAL' ||
      dto.reviewStage === 'SECOND_APPROVAL'
    ) {
      const canApprove =
        user.roles.includes(RoleCode.LEGAL_REVIEW_OFFICER) ||
        user.roles.includes(RoleCode.GLOBAL_SUPER_ADMIN);
      if (!canApprove) {
        throw new ForbiddenException(
          'Mandatory review policy: only an independent Legal Review Officer may approve legal sources.',
        );
      }
      if (source.submittedById === user.userId) {
        throw new ForbiddenException(
          'Independence rule: the submitter of a legal source cannot independently approve it.',
        );
      }
    }

    if (dto.reviewStage === 'SECOND_APPROVAL') {
      const firstApproval = source.reviews.find(
        (r) => r.reviewStage === 'INDEPENDENT_APPROVAL' && r.decision === 'APPROVED',
      );
      if (!firstApproval) {
        throw new BadRequestException('First independent approval must be completed before second approval.');
      }
      if (firstApproval.reviewerId === user.userId) {
        throw new ForbiddenException(
          'Dual-approval rule: high-impact legal sources require two different approvers.',
        );
      }
    }

    let nextStatus = source.status;
    if (dto.decision === 'REJECTED') {
      nextStatus = LegalSourceStatus.REJECTED;
    } else if (dto.decision === 'CHANGES_REQUESTED') {
      nextStatus = LegalSourceStatus.UNDER_RESEARCH_REVIEW;
    } else if (dto.decision === 'APPROVED') {
      if (dto.reviewStage === 'RESEARCH_REVIEW') {
        nextStatus = LegalSourceStatus.AWAITING_INDEPENDENT_APPROVAL;
      } else if (dto.reviewStage === 'INDEPENDENT_APPROVAL') {
        nextStatus = source.highImpact
          ? LegalSourceStatus.AWAITING_SECOND_APPROVAL
          : LegalSourceStatus.PUBLISHED_VERIFIED;
      } else if (dto.reviewStage === 'SECOND_APPROVAL') {
        nextStatus = LegalSourceStatus.PUBLISHED_VERIFIED;
      }
    }

    const review = await this.prisma.legalSourceReview.create({
      data: {
        legalSourceId: sourceId,
        reviewerId: user.userId,
        reviewStage: dto.reviewStage,
        decision: dto.decision,
        checklist: (dto.checklist ?? undefined) as any,
        notes: dto.notes,
      },
    });

    const updatedSource = await this.prisma.legalSource.update({
      where: { id: sourceId },
      data: {
        status: nextStatus,
        lastReviewedAt: new Date(),
        nextReviewDate:
          nextStatus === LegalSourceStatus.PUBLISHED_VERIFIED
            ? new Date(Date.now() + 180 * 24 * 60 * 60 * 1000)
            : source.nextReviewDate,
      },
    });

    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      countryId: source.countryId,
      action: `LEGAL_SOURCE_${dto.reviewStage}_${dto.decision}`,
      resourceType: 'LEGAL_SOURCE',
      resourceId: sourceId,
      metadata: { nextStatus },
    });

    return { review, source: updatedSource };
  }

  async addVersion(
    user: AuthUserContext,
    sourceId: string,
    dto: {
      changeSummary: string;
      fullText?: string;
      effectiveFrom?: string;
      sections?: Array<{ sectionNumber: string; heading?: string; bodyText: string; subjectTags?: string[] }>;
    },
  ) {
    const source = await this.prisma.legalSource.findUnique({
      where: { id: sourceId },
      include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
    });
    if (!source) throw new NotFoundException('Legal source not found.');

    const nextVersionNum = (source.versions[0]?.versionNumber ?? 0) + 1;

    await this.prisma.legalSourceVersion.updateMany({
      where: { legalSourceId: sourceId, isCurrent: true },
      data: { isCurrent: false, effectiveTo: new Date() },
    });

    const version = await this.prisma.legalSourceVersion.create({
      data: {
        legalSourceId: sourceId,
        versionNumber: nextVersionNum,
        isCurrent: true,
        effectiveFrom: dto.effectiveFrom ? new Date(dto.effectiveFrom) : new Date(),
        fullText: dto.fullText ?? null,
        checksumSha256: dto.fullText ? sha256Hex(dto.fullText) : null,
        changeSummary: dto.changeSummary,
        sections: dto.sections?.length
          ? {
              create: dto.sections.map((s, idx) => ({
                sectionNumber: s.sectionNumber,
                heading: s.heading,
                bodyText: s.bodyText,
                subjectTags: s.subjectTags ?? [],
                orderIndex: idx + 1,
              })),
            }
          : undefined,
      },
      include: { sections: true },
    });

    await this.prisma.legalSource.update({
      where: { id: sourceId },
      data: { status: LegalSourceStatus.UNDER_RESEARCH_REVIEW },
    });

    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      countryId: source.countryId,
      action: 'LEGAL_SOURCE_VERSION_ADDED',
      resourceType: 'LEGAL_SOURCE',
      resourceId: sourceId,
      metadata: { versionNumber: nextVersionNum },
    });

    return version;
  }

  async searchSources(query: {
    q?: string;
    countryId?: string;
    instrumentType?: string;
    status?: string;
    includeUnverifiedTest?: boolean;
  }) {
    const q = query.q?.trim();
    const sources = await this.prisma.legalSource.findMany({
      where: {
        ...(query.countryId ? { countryId: query.countryId } : {}),
        ...(query.instrumentType ? { instrumentType: query.instrumentType } : {}),
        ...(query.status
          ? { status: query.status }
          : query.includeUnverifiedTest
            ? {}
            : { status: { in: [LegalSourceStatus.PUBLISHED_VERIFIED, LegalSourceStatus.UNVERIFIED_TEST_DATA] } }),
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { shortCitation: { contains: q, mode: 'insensitive' } },
                { jurisdictionLabel: { contains: q, mode: 'insensitive' } },
                {
                  versions: {
                    some: {
                      sections: {
                        some: {
                          OR: [
                            { heading: { contains: q, mode: 'insensitive' } },
                            { bodyText: { contains: q, mode: 'insensitive' } },
                            { sectionNumber: { contains: q, mode: 'insensitive' } },
                          ],
                        },
                      },
                    },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        country: { select: { id: true, name: true, isoCode: true } },
        versions: {
          where: { isCurrent: true },
          include: { sections: { orderBy: { orderIndex: 'asc' } } },
        },
        reviews: { orderBy: { createdAt: 'desc' }, take: 3 },
      },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    });

    return sources.map((s) => ({
      ...s,
      verificationNotice:
        s.status === LegalSourceStatus.PUBLISHED_VERIFIED
          ? 'VERIFIED_LEGAL_SOURCE'
          : 'UNVERIFIED_OR_TEST_DATA — DO NOT RELY AS OFFICIAL GAZETTED LAW',
    }));
  }

  async listInstitutions(countryId?: string) {
    return this.prisma.institution.findMany({
      where: countryId ? { countryId } : {},
      orderBy: { name: 'asc' },
    });
  }

  async createCourtCase(
    user: AuthUserContext,
    dto: {
      countryId: string;
      caseName: string;
      courtName: string;
      courtLevel: string;
      decisionDate?: string;
      bindingStatus?: string;
      factsSummary?: string;
      issuesSummary?: string;
      holdingSummary?: string;
      principles?: string[];
      citationText?: string;
      isTestData?: boolean;
    },
  ) {
    const courtCase = await this.prisma.courtCase.create({
      data: {
        countryId: dto.countryId,
        caseName: dto.caseName,
        courtName: dto.courtName,
        courtLevel: dto.courtLevel,
        decisionDate: dto.decisionDate ? new Date(dto.decisionDate) : null,
        bindingStatus: dto.bindingStatus || 'UNVERIFIED',
        factsSummary: dto.factsSummary,
        issuesSummary: dto.issuesSummary,
        holdingSummary: dto.holdingSummary,
        principles: dto.principles ?? [],
        isTestData: Boolean(dto.isTestData),
        citations: dto.citationText
          ? { create: [{ citationText: dto.citationText, isPrimary: true }] }
          : undefined,
      },
      include: { citations: true },
    });

    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      countryId: dto.countryId,
      action: 'COURT_CASE_CREATED',
      resourceType: 'COURT_CASE',
      resourceId: courtCase.id,
    });
    return courtCase;
  }

  async searchCourtCases(q?: string, countryId?: string) {
    return this.prisma.courtCase.findMany({
      where: {
        ...(countryId ? { countryId } : {}),
        ...(q
          ? {
              OR: [
                { caseName: { contains: q, mode: 'insensitive' } },
                { courtName: { contains: q, mode: 'insensitive' } },
                { holdingSummary: { contains: q, mode: 'insensitive' } },
                { citations: { some: { citationText: { contains: q, mode: 'insensitive' } } } },
              ],
            }
          : {}),
      },
      include: { citations: true, country: { select: { name: true, isoCode: true } } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }
}
