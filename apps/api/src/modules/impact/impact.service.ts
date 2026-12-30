import { ForbiddenException, Injectable } from '@nestjs/common';
import { AuthUserContext, LegalSourceStatus, RoleCode } from '@justiceline/contracts';
import { PrismaService } from '../../common/prisma.service';

const CHILD_PRIVACY_THRESHOLD = 5;

function applyPrivacyThreshold(count: number): number | string {
  if (count === 0) return 0;
  if (count < CHILD_PRIVACY_THRESHOLD) {
    return `<${CHILD_PRIVACY_THRESHOLD} (suppressed for child privacy)`;
  }
  return count;
}

@Injectable()
export class ImpactService {
  constructor(private readonly prisma: PrismaService) {}

  async getPublicImpact() {
    const [
      totalUsers,
      testUsers,
      countriesOperational,
      countriesConfigured,
      verifiedLegalSources,
      totalLegalSources,
      aiInteractions,
      totalCases,
      totalReferrals,
      acceptedReferrals,
      verifiedLawyers,
      verifiedOrganisations,
      childCasesTotal,
      childCasesEscalated,
      childCasesCompletedFollowUp,
      feedbackAgg,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { isTestAccount: true } }),
      this.prisma.countryOnboardingChecklist.count({ where: { operationalApproved: true } }),
      this.prisma.country.count(),
      this.prisma.legalSource.count({ where: { status: LegalSourceStatus.PUBLISHED_VERIFIED } }),
      this.prisma.legalSource.count(),
      this.prisma.aiConversation.count(),
      this.prisma.clientCase.count(),
      this.prisma.lawyerReferral.count(),
      this.prisma.lawyerReferral.count({ where: { status: 'ACCEPTED' } }),
      this.prisma.lawyer.count({ where: { verificationStatus: 'VERIFIED' } }),
      this.prisma.referralOrganisation.count({ where: { verificationStatus: 'VERIFIED' } }),
      this.prisma.childProtectionCase.count(),
      this.prisma.childProtectionCase.count({ where: { requiresHumanEscalation: true } }),
      this.prisma.childProtectionCase.count({ where: { followUpStatus: 'COMPLETED' } }),
      this.prisma.userFeedbackSurvey.aggregate({
        _avg: { understandingScore: true, satisfactionScore: true, accessibilityScore: true },
        _count: true,
      }),
    ]);

    const countries = await this.prisma.country.findMany({
      select: { supportedLanguages: true },
    });
    const supportedLanguages = Array.from(
      new Set(countries.flatMap((c) => c.supportedLanguages)),
    );

    const referralAcceptanceRatePct =
      totalReferrals > 0 ? Math.round((acceptedReferrals / totalReferrals) * 100) : 0;

    return {
      updatedAt: new Date().toISOString(),
      environmentNotice:
        testUsers > 0
          ? 'DEVELOPMENT / TEST ENVIRONMENT: Counts include local development test records. Never present development test metrics as real pilot beneficiary impact.'
          : 'LIVE PRODUCTION MEASUREMENTS',
      metrics: {
        totalUsers,
        countriesConfigured,
        countriesOperationalApproved: countriesOperational,
        supportedLanguagesCount: supportedLanguages.length,
        supportedLanguages,
        verifiedLegalSources,
        totalLegalSources,
        legalInformationInteractions: aiInteractions,
        totalGeneralCases: totalCases,
        verifiedLawyers,
        verifiedOrganisations,
        totalReferrals,
        acceptedReferrals,
        referralAcceptanceRatePct,
        feedbackResponsesCount: feedbackAgg._count,
        averageUnderstandingScore: feedbackAgg._avg.understandingScore
          ? Number(feedbackAgg._avg.understandingScore.toFixed(2))
          : null,
        averageSatisfactionScore: feedbackAgg._avg.satisfactionScore
          ? Number(feedbackAgg._avg.satisfactionScore.toFixed(2))
          : null,
      },
      childProtectionAggregated: {
        privacyThresholdApplied: CHILD_PRIVACY_THRESHOLD,
        totalSafeReports: applyPrivacyThreshold(childCasesTotal),
        escalatedToHumanSafeguarding: applyPrivacyThreshold(childCasesEscalated),
        completedFollowUps: applyPrivacyThreshold(childCasesCompletedFollowUp),
        privacyNotice:
          'Child-protection counts below 5 are automatically suppressed to prevent re-identification. No child identities or individual case records are ever exposed publicly.',
      },
      methodology: {
        source: 'Direct real-time PostgreSQL aggregations (zero hardcoded or simulated numbers).',
        referralAcceptanceRate: '(acceptedReferrals / totalReferrals) * 100',
        childPrivacyProtection:
          'k-anonymity threshold suppression (<5) applied to all public child-protection counters.',
      },
    };
  }

  async getInternalMonitoring(user: AuthUserContext) {
    const allowed =
      user.roles.includes(RoleCode.GLOBAL_SUPER_ADMIN) ||
      user.roles.includes(RoleCode.GLOBAL_OPERATIONS_MANAGER) ||
      user.roles.includes(RoleCode.COUNTRY_ADMIN) ||
      user.roles.includes(RoleCode.SAFEGUARDING_OFFICER);
    if (!allowed) {
      throw new ForbiddenException('Authorised internal monitoring role required.');
    }

    const publicImpact = await this.getPublicImpact();
    const onboardingStatuses = await this.prisma.countryOnboardingChecklist.findMany({
      include: { country: { select: { name: true, isoCode: true, status: true } } },
    });

    return {
      ...publicImpact,
      onboardingStatuses,
    };
  }

  async exportCsvReport(user: AuthUserContext): Promise<string> {
    const data = await this.getInternalMonitoring(user);
    const rows: string[][] = [
      ['Metric', 'Value', 'UpdatedAt'],
      ['Total Users', String(data.metrics.totalUsers), data.updatedAt],
      ['Countries Configured', String(data.metrics.countriesConfigured), data.updatedAt],
      ['Countries Operational Approved', String(data.metrics.countriesOperationalApproved), data.updatedAt],
      ['Verified Legal Sources', String(data.metrics.verifiedLegalSources), data.updatedAt],
      ['AI Legal Interactions', String(data.metrics.legalInformationInteractions), data.updatedAt],
      ['General Cases', String(data.metrics.totalGeneralCases), data.updatedAt],
      ['Verified Lawyers', String(data.metrics.verifiedLawyers), data.updatedAt],
      ['Verified Organisations', String(data.metrics.verifiedOrganisations), data.updatedAt],
      ['Referral Acceptance Rate (%)', String(data.metrics.referralAcceptanceRatePct), data.updatedAt],
      ['Child Protection Reports (Privacy-Thresholded)', String(data.childProtectionAggregated.totalSafeReports), data.updatedAt],
    ];
    return rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
  }

  async submitFeedback(
    user: AuthUserContext | null,
    dto: {
      countryId?: string;
      serviceArea: string;
      understandingScore: number;
      satisfactionScore: number;
      accessibilityScore?: number;
      comment?: string;
    },
  ) {
    return this.prisma.userFeedbackSurvey.create({
      data: {
        userId: user?.userId ?? null,
        countryId: dto.countryId ?? null,
        serviceArea: dto.serviceArea || 'GENERAL_JUSTICE',
        understandingScore: Math.min(5, Math.max(1, Number(dto.understandingScore))),
        satisfactionScore: Math.min(5, Math.max(1, Number(dto.satisfactionScore))),
        accessibilityScore: dto.accessibilityScore
          ? Math.min(5, Math.max(1, Number(dto.accessibilityScore)))
          : null,
        comment: dto.comment,
        isTestRecord: process.env.NODE_ENV !== 'production',
      },
    });
  }
}
