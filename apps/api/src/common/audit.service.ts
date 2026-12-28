import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(entry: {
    actorId?: string | null;
    actorRoles?: string[];
    countryId?: string | null;
    divisionId?: string | null;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    outcome?: 'SUCCESS' | 'DENIED' | 'ERROR';
    ipAddress?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        actorId: entry.actorId ?? null,
        actorRoles: entry.actorRoles ?? [],
        countryId: entry.countryId ?? null,
        divisionId: entry.divisionId ?? null,
        action: entry.action,
        resourceType: entry.resourceType,
        resourceId: entry.resourceId ?? null,
        outcome: entry.outcome ?? 'SUCCESS',
        ipAddress: entry.ipAddress ?? null,
        metadata: (entry.metadata ?? undefined) as any,
      },
    });
  }

  async logCaseAccess(entry: {
    caseId: string;
    userId: string;
    action: string;
    reason?: string;
    ipAddress?: string | null;
  }): Promise<void> {
    await this.prisma.caseAccessLog.create({
      data: {
        caseId: entry.caseId,
        userId: entry.userId,
        action: entry.action,
        reason: entry.reason,
        ipAddress: entry.ipAddress ?? null,
      },
    });
  }
}
