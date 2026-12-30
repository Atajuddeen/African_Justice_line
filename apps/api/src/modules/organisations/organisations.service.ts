import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthUserContext, RoleCode } from '@justiceline/contracts';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';

const VALID_CATEGORIES = new Set([
  'LEGAL_AID',
  'CHILD_PROTECTION',
  'HUMAN_RIGHTS',
  'PUBLIC_INSTITUTION',
  'APPROVED_REFERRAL',
]);

@Injectable()
export class OrganisationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listDirectory(query: {
    countryId?: string;
    serviceCategory?: string;
    q?: string;
    includePending?: boolean;
  }) {
    const q = query.q?.trim();
    return this.prisma.referralOrganisation.findMany({
      where: {
        ...(query.includePending ? {} : { verificationStatus: 'VERIFIED' }),
        ...(query.countryId ? { countryId: query.countryId } : {}),
        ...(query.serviceCategory ? { serviceCategory: query.serviceCategory } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { locationLabel: { contains: q, mode: 'insensitive' } },
                { servicesDescription: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { country: { select: { id: true, name: true, isoCode: true } } },
      orderBy: [{ verificationStatus: 'asc' }, { name: 'asc' }],
    });
  }

  async registerOrganisation(
    user: AuthUserContext,
    dto: {
      countryId: string;
      divisionId?: string;
      name: string;
      serviceCategory: string;
      locationLabel: string;
      officialContact: Record<string, string>;
      servicesDescription: string;
      supportedLanguages?: string[];
      isTestData?: boolean;
    },
  ) {
    if (!VALID_CATEGORIES.has(dto.serviceCategory)) {
      throw new BadRequestException('Invalid serviceCategory.');
    }

    // NEVER automatically verify newly registered organisations
    const org = await this.prisma.referralOrganisation.create({
      data: {
        countryId: dto.countryId,
        divisionId: dto.divisionId ?? null,
        name: dto.name.trim(),
        serviceCategory: dto.serviceCategory,
        locationLabel: dto.locationLabel.trim(),
        officialContact: dto.officialContact as any,
        servicesDescription: dto.servicesDescription.trim(),
        supportedLanguages: dto.supportedLanguages ?? ['en'],
        verificationStatus: 'PENDING_VERIFICATION',
        isTestData: Boolean(dto.isTestData),
      },
    });

    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      countryId: dto.countryId,
      action: 'ORGANISATION_REGISTERED',
      resourceType: 'REFERRAL_ORGANISATION',
      resourceId: org.id,
      metadata: { serviceCategory: dto.serviceCategory, verificationStatus: org.verificationStatus },
    });

    return org;
  }

  async verifyOrganisation(
    verifier: AuthUserContext,
    orgId: string,
    dto: { decision: 'VERIFIED' | 'REJECTED' | 'SUSPENDED'; verificationEvidence: string },
  ) {
    const canVerify =
      verifier.roles.includes(RoleCode.GLOBAL_SUPER_ADMIN) ||
      verifier.roles.includes(RoleCode.COUNTRY_ADMIN) ||
      verifier.roles.includes(RoleCode.LAWYER_VERIFICATION_OFFICER) ||
      verifier.roles.includes(RoleCode.SAFEGUARDING_OFFICER);

    if (!canVerify) {
      throw new ForbiddenException('Insufficient permissions to verify referral organisations.');
    }

    const existing = await this.prisma.referralOrganisation.findUnique({ where: { id: orgId } });
    if (!existing) throw new NotFoundException('Organisation not found.');

    const updated = await this.prisma.referralOrganisation.update({
      where: { id: orgId },
      data: {
        verificationStatus: dto.decision,
        verifiedAt: dto.decision === 'VERIFIED' ? new Date() : existing.verifiedAt,
        verifiedById: verifier.userId,
        verificationEvidence: dto.verificationEvidence,
        lastReviewedAt: new Date(),
      },
    });

    await this.audit.log({
      actorId: verifier.userId,
      actorRoles: verifier.roles,
      countryId: existing.countryId,
      action: `ORGANISATION_VERIFICATION_${dto.decision}`,
      resourceType: 'REFERRAL_ORGANISATION',
      resourceId: orgId,
    });

    return updated;
  }
}
