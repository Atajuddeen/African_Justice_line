import { Injectable } from '@nestjs/common';
import { AuthUserContext, LegalSourceStatus } from '@justiceline/contracts';
import { PrismaService } from '../../common/prisma.service';
import { TerritoryAccessService } from '../../common/territory.service';

@Injectable()
export class DashboardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly territoryAccess: TerritoryAccessService,
  ) {}

  async getGlobalDashboard() {
    const [
      countriesCount,
      activeCountries,
      usersCount,
      casesCount,
      urgentCasesCount,
      verifiedLawyersCount,
      pendingLawyersCount,
      verifiedSourcesCount,
      pendingSourcesCount,
      openTicketsCount,
      recentAuditLogs,
      providers,
    ] = await Promise.all([
      this.prisma.country.count(),
      this.prisma.country.findMany({
        select: {
          id: true,
          isoCode: true,
          name: true,
          status: true,
          _count: { select: { divisions: true, clientCases: true, lawyers: true, legalSources: true } },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.user.count(),
      this.prisma.clientCase.count(),
      this.prisma.clientCase.count({ where: { urgencyLevel: { in: ['HIGH', 'EMERGENCY'] } } }),
      this.prisma.lawyer.count({ where: { verificationStatus: 'VERIFIED' } }),
      this.prisma.lawyer.count({ where: { verificationStatus: 'PENDING' } }),
      this.prisma.legalSource.count({ where: { status: LegalSourceStatus.PUBLISHED_VERIFIED } }),
      this.prisma.legalSource.count({
        where: {
          status: {
            in: [
              LegalSourceStatus.SUBMITTED,
              LegalSourceStatus.UNDER_RESEARCH_REVIEW,
              LegalSourceStatus.AWAITING_INDEPENDENT_APPROVAL,
              LegalSourceStatus.AWAITING_SECOND_APPROVAL,
            ],
          },
        },
      }),
      this.prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      this.prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 15 }),
      this.prisma.providerIntegration.findMany(),
    ]);

    return {
      scope: 'GLOBAL',
      metrics: {
        countriesCount,
        usersCount,
        casesCount,
        urgentCasesCount,
        verifiedLawyersCount,
        pendingLawyersCount,
        verifiedSourcesCount,
        pendingSourcesCount,
        openTicketsCount,
      },
      countries: activeCountries,
      providers,
      recentAuditLogs,
    };
  }

  async getCountryDashboard(user: AuthUserContext, countryId: string) {
    await this.territoryAccess.assertCanAccessTerritory(user, countryId, null);

    const [
      country,
      divisions,
      casesByStatus,
      urgentCases,
      lawyersByStatus,
      legalSources,
      openTickets,
      auditLogs,
    ] = await Promise.all([
      this.prisma.country.findUnique({ where: { id: countryId }, include: { levelTypes: true } }),
      this.prisma.administrativeDivision.findMany({
        where: { countryId },
        include: { levelType: true, _count: { select: { clientCases: true, lawyers: true } } },
        orderBy: [{ levelType: { levelRank: 'asc' } }, { displayName: 'asc' }],
      }),
      this.prisma.clientCase.groupBy({
        by: ['status'],
        where: { countryId },
        _count: true,
      }),
      this.prisma.clientCase.count({
        where: { countryId, urgencyLevel: { in: ['HIGH', 'EMERGENCY'] } },
      }),
      this.prisma.lawyer.groupBy({
        by: ['verificationStatus'],
        where: { countryId },
        _count: true,
      }),
      this.prisma.legalSource.findMany({
        where: { countryId },
        select: { id: true, title: true, status: true, instrumentType: true, highImpact: true, isTestData: true, updatedAt: true },
        orderBy: { updatedAt: 'desc' },
        take: 20,
      }),
      this.prisma.supportTicket.count({ where: { countryId, status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      this.prisma.auditLog.findMany({ where: { countryId }, orderBy: { createdAt: 'desc' }, take: 15 }),
    ]);

    return {
      scope: 'COUNTRY',
      country,
      metrics: {
        divisionsCount: divisions.length,
        urgentCases,
        openTickets,
      },
      casesByStatus,
      lawyersByStatus,
      divisions,
      legalSources,
      auditLogs,
    };
  }

  async getTerritoryDashboard(user: AuthUserContext) {
    const filter = await this.territoryAccess.getTerritoryFilter(user);
    const [cases, lawyers, divisions, auditLogs] = await Promise.all([
      this.prisma.clientCase.findMany({
        where: filter,
        select: {
          id: true,
          caseReference: true,
          title: true,
          caseType: true,
          urgencyLevel: true,
          status: true,
          isTestRecord: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      this.prisma.lawyer.findMany({
        where: filter,
        select: { id: true, lawyerCode: true, fullLegalName: true, verificationStatus: true },
        take: 30,
      }),
      this.prisma.administrativeDivision.findMany({
        where: filter.divisionId
          ? { id: filter.divisionId }
          : filter.countryId
            ? { countryId: filter.countryId }
            : {},
        include: { levelType: true },
      }),
      this.prisma.auditLog.findMany({
        where: filter.countryId ? { countryId: filter.countryId } : {},
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    return {
      scope: 'TERRITORY',
      assignedTerritories: user.territories,
      metrics: {
        casesCount: cases.length,
        urgentCasesCount: cases.filter((c) => c.urgencyLevel === 'HIGH' || c.urgencyLevel === 'EMERGENCY').length,
        lawyersCount: lawyers.length,
        divisionsCount: divisions.length,
      },
      cases,
      lawyers,
      divisions,
      auditLogs,
    };
  }

  async getLegalOpsDashboard() {
    const [pendingSources, pendingLawyers, openComplaints, openTickets] = await Promise.all([
      this.prisma.legalSource.findMany({
        where: { status: { not: LegalSourceStatus.PUBLISHED_VERIFIED } },
        include: { country: { select: { name: true } }, reviews: true },
        orderBy: { updatedAt: 'desc' },
        take: 30,
      }),
      this.prisma.lawyer.findMany({
        where: { verificationStatus: { in: ['PENDING', 'UNDER_REVIEW'] } },
        include: { country: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      this.prisma.lawyerComplaint.findMany({
        where: { status: { not: 'RESOLVED' } },
        include: { lawyer: { select: { lawyerCode: true, fullLegalName: true } } },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.prisma.supportTicket.findMany({
        where: { status: { in: ['OPEN', 'IN_PROGRESS'] } },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ]);

    return {
      pendingSources,
      pendingLawyers,
      openComplaints,
      openTickets,
    };
  }

  async getAuditLogs(user: AuthUserContext) {
    const isGlobal = this.territoryAccess.isGlobalAdmin(user);
    const filter = isGlobal ? {} : await this.territoryAccess.getTerritoryFilter(user);
    return this.prisma.auditLog.findMany({
      where: filter.countryId ? { countryId: filter.countryId } : {},
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async getNotifications(user: AuthUserContext) {
    return this.prisma.notification.findMany({
      where: { userId: user.userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }
}
