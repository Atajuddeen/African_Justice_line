import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import { loadAppConfig } from '@justiceline/config';
import { AuthUserContext, CaseStatus, RoleCode } from '@justiceline/contracts';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import { TerritoryAccessService } from '../../common/territory.service';
import {
  decryptBufferAes256Gcm,
  encryptBufferAes256Gcm,
  sha256Hex,
  signDownloadToken,
  verifyDownloadToken,
} from '../../common/crypto.util';
import { s3SignedRequest } from '../../common/s3.util';
import { SettingsService } from '../settings/settings.service';

const ALLOWED_UPLOAD_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

@Injectable()
export class CasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly territoryAccess: TerritoryAccessService,
    private readonly settings: SettingsService,
  ) {}

  private async resolveStorageConfig() {
    const cfg = loadAppConfig();
    const db = await this.settings.getDecryptedProviderConfig('OBJECT_STORAGE');
    const mode = (db?.mode || cfg.storage.mode) === 's3' ? 's3' : 'local';
    return {
      mode,
      localDir: cfg.storage.localDir,
      endpoint: db?.endpoint || cfg.storage.endpoint || '',
      region: db?.region || 'us-east-1',
      bucket: db?.bucket || cfg.storage.bucket,
      accessKey: db?.accessKey || cfg.storage.accessKey || '',
      secretKey: db?.secretKey || cfg.storage.secretKey || '',
    };
  }

  private async generateCaseReference(countryId: string): Promise<string> {
    const country = await this.prisma.country.findUnique({ where: { id: countryId } });
    const iso = country?.isoCode || 'XX';
    const year = new Date().getFullYear();
    const count = await this.prisma.clientCase.count({ where: { countryId } });
    const seq = String(count + 1).padStart(6, '0');
    return `JL-${iso}-${year}-${seq}`;
  }

  /**
   * Case-Level Access Control (Deny-by-default).
   * - Citizens can ONLY access their own cases.
   * - Lawyers can ONLY access cases where they are an active participant / accepted referral.
   * - Country/State/LGA admins do NOT automatically access every confidential case unless explicitly assigned
   *   or holding legitimate territory oversight (still strictly audited in case_access_logs).
   */
  async assertCaseAccess(
    user: AuthUserContext,
    caseId: string,
    action: string,
    ipAddress?: string,
  ) {
    const clientCase = await this.prisma.clientCase.findUnique({
      where: { id: caseId },
      include: { participants: { where: { active: true } } },
    });
    if (!clientCase) throw new NotFoundException('Case not found.');

    const isOwner = clientCase.clientId === user.userId;
    const isParticipant = clientCase.participants.some((p) => p.userId === user.userId);
    const isGlobalSuper = user.roles.includes(RoleCode.GLOBAL_SUPER_ADMIN);
    const isSafeguardingOrSupport =
      user.roles.includes(RoleCode.SAFEGUARDING_OFFICER) ||
      user.roles.includes(RoleCode.CUSTOMER_SUPPORT_OFFICER) ||
      user.roles.includes(RoleCode.CASE_ASSIGNMENT_OFFICER);

    if (!isOwner && !isParticipant && !isGlobalSuper) {
      if (isSafeguardingOrSupport) {
        await this.territoryAccess.assertCanAccessTerritory(
          user,
          clientCase.countryId,
          clientCase.divisionId,
        );
      } else {
        await this.audit.log({
          actorId: user.userId,
          actorRoles: user.roles,
          countryId: clientCase.countryId,
          divisionId: clientCase.divisionId,
          action: 'CASE_ACCESS_DENIED',
          resourceType: 'CLIENT_CASE',
          resourceId: caseId,
          outcome: 'DENIED',
          ipAddress,
        });
        throw new ForbiddenException(
          'Case access denied: you are not an authorised participant on this case.',
        );
      }
    }

    await this.audit.logCaseAccess({
      caseId,
      userId: user.userId,
      action,
      ipAddress,
    });

    return clientCase;
  }

  async createCase(
    user: AuthUserContext,
    dto: {
      countryId: string;
      divisionId?: string;
      jurisdictionLabel?: string;
      incidentDate?: string;
      incidentLocation?: string;
      caseType: string;
      title: string;
      summary: string;
      preferredLanguage?: string;
      safeContactPref?: string;
      urgencyLevel?: 'LOW' | 'STANDARD' | 'HIGH' | 'EMERGENCY';
      isSeriousCase?: boolean;
      trafficIncident?: {
        agencyName: string;
        officerDetails?: string;
        actionTaken: string;
        allegedOffence?: string;
        noticeOrReceipt?: string;
        amountDemanded?: number;
        amountPaid?: number;
        propertyTaken?: string;
        injuryOrDetention?: boolean;
      };
    },
  ) {
    const caseReference = await this.generateCaseReference(dto.countryId);
    const isSerious =
      Boolean(dto.isSeriousCase) ||
      dto.urgencyLevel === 'EMERGENCY' ||
      dto.urgencyLevel === 'HIGH' ||
      dto.caseType === 'POLICE_DETENTION' ||
      Boolean(dto.trafficIncident?.injuryOrDetention);

    const recoveryCodePlain = crypto.randomBytes(4).toString('hex').toUpperCase();

    const created = await this.prisma.clientCase.create({
      data: {
        caseReference,
        clientId: user.userId,
        countryId: dto.countryId,
        divisionId: dto.divisionId ?? null,
        jurisdictionLabel: dto.jurisdictionLabel,
        incidentDate: dto.incidentDate ? new Date(dto.incidentDate) : null,
        incidentLocation: dto.incidentLocation,
        caseType: dto.caseType,
        title: dto.title,
        summary: dto.summary,
        preferredLanguage: dto.preferredLanguage || 'en',
        safeContactPref: dto.safeContactPref || 'IN_APP',
        urgencyLevel: dto.urgencyLevel || (isSerious ? 'HIGH' : 'STANDARD'),
        isSeriousCase: isSerious,
        requiresHumanReview: isSerious,
        status: isSerious ? CaseStatus.HUMAN_REVIEW : CaseStatus.NEW,
        recoveryCodeHash: sha256Hex(recoveryCodePlain),
        participants: {
          create: [{ userId: user.userId, participantRole: 'CLIENT' }],
        },
        events: {
          create: {
            actorId: user.userId,
            eventType: 'CASE_CREATED',
            description: `Case ${caseReference} created (${dto.caseType}).`,
          },
        },
        trafficIncidents: dto.trafficIncident
          ? {
              create: {
                agencyName: dto.trafficIncident.agencyName,
                officerDetails: dto.trafficIncident.officerDetails,
                actionTaken: dto.trafficIncident.actionTaken,
                allegedOffence: dto.trafficIncident.allegedOffence,
                noticeOrReceipt: dto.trafficIncident.noticeOrReceipt,
                amountDemanded: dto.trafficIncident.amountDemanded,
                amountPaid: dto.trafficIncident.amountPaid,
                propertyTaken: dto.trafficIncident.propertyTaken,
                injuryOrDetention: Boolean(dto.trafficIncident.injuryOrDetention),
              },
            }
          : undefined,
      },
      include: { trafficIncidents: true, events: true },
    });

    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      countryId: dto.countryId,
      divisionId: dto.divisionId ?? null,
      action: 'CASE_CREATED',
      resourceType: 'CLIENT_CASE',
      resourceId: created.id,
      metadata: { caseReference, isSerious },
    });

    return {
      ...created,
      oneTimeRecoveryCode: recoveryCodePlain,
      recoveryNotice:
        'Store this recovery code safely. A case reference alone CANNOT authenticate you if you change phone numbers.',
    };
  }

  async listCases(user: AuthUserContext, status?: string) {
    if (user.roles.includes(RoleCode.GLOBAL_SUPER_ADMIN)) {
      return this.prisma.clientCase.findMany({
        where: status ? { status } : {},
        include: { country: { select: { name: true, isoCode: true } }, division: { select: { displayName: true } } },
        orderBy: { updatedAt: 'desc' },
        take: 100,
      });
    }

    if (
      user.roles.includes(RoleCode.CUSTOMER_SUPPORT_OFFICER) ||
      user.roles.includes(RoleCode.CASE_ASSIGNMENT_OFFICER) ||
      user.roles.includes(RoleCode.SAFEGUARDING_OFFICER)
    ) {
      const terr = await this.territoryAccess.getTerritoryFilter(user);
      return this.prisma.clientCase.findMany({
        where: { ...terr, ...(status ? { status } : {}) },
        include: { country: { select: { name: true, isoCode: true } }, division: { select: { displayName: true } } },
        orderBy: { updatedAt: 'desc' },
        take: 100,
      });
    }

    // Citizens and Lawyers ONLY see cases where they are owner or active participant
    return this.prisma.clientCase.findMany({
      where: {
        ...(status ? { status } : {}),
        OR: [
          { clientId: user.userId },
          { participants: { some: { userId: user.userId, active: true } } },
        ],
      },
      include: { country: { select: { name: true, isoCode: true } }, division: { select: { displayName: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getCaseById(user: AuthUserContext, caseId: string, ip?: string) {
    await this.assertCaseAccess(user, caseId, 'VIEW_CASE', ip);
    return this.prisma.clientCase.findUnique({
      where: { id: caseId },
      include: {
        country: { select: { id: true, name: true, isoCode: true } },
        division: { select: { id: true, displayName: true } },
        events: { orderBy: { createdAt: 'desc' } },
        documents: {
          select: {
            id: true,
            originalFileName: true,
            mimeType: true,
            sizeBytes: true,
            malwareScanStatus: true,
            description: true,
            createdAt: true,
          },
        },
        consents: true,
        referrals: { include: { lawyer: { select: { id: true, lawyerCode: true, fullLegalName: true } } } },
        trafficIncidents: true,
        safeguardingRecords: true,
        messages: {
          orderBy: { createdAt: 'asc' },
          include: { sender: { select: { id: true, profile: { select: { fullName: true } } } } },
        },
      },
    });
  }

  async updateStatus(
    user: AuthUserContext,
    caseId: string,
    dto: { status: CaseStatus; closureReason?: string; humanReviewed?: boolean },
  ) {
    const existing = await this.assertCaseAccess(user, caseId, 'UPDATE_STATUS');

    // Serious cases MUST NOT be closed without verified human review
    const isClosing =
      dto.status === CaseStatus.RESOLVED || dto.status === CaseStatus.CLOSED_AFTER_HUMAN_REVIEW;
    if (existing.isSeriousCase && isClosing) {
      const canCloseSerious =
        user.roles.includes(RoleCode.SAFEGUARDING_OFFICER) ||
        user.roles.includes(RoleCode.CUSTOMER_SUPPORT_OFFICER) ||
        user.roles.includes(RoleCode.GLOBAL_SUPER_ADMIN);
      if (!canCloseSerious || !dto.humanReviewed) {
        throw new ForbiddenException(
          'Safeguarding policy: serious cases require authorised human officer review before closure.',
        );
      }
    }

    const updated = await this.prisma.clientCase.update({
      where: { id: caseId },
      data: {
        status: dto.status,
        closureReason: dto.closureReason ?? existing.closureReason,
        ...(dto.humanReviewed
          ? { humanReviewedById: user.userId, humanReviewedAt: new Date() }
          : {}),
      },
    });

    await this.prisma.caseEvent.create({
      data: {
        caseId,
        actorId: user.userId,
        eventType: 'STATUS_CHANGED',
        description: `Case status changed from ${existing.status} to ${dto.status}.`,
      },
    });

    return updated;
  }

  async recordConsent(
    user: AuthUserContext,
    caseId: string,
    dto: { consentType: string; granted: boolean; scopeText: string },
  ) {
    await this.assertCaseAccess(user, caseId, 'RECORD_CONSENT');
    return this.prisma.caseConsent.create({
      data: {
        caseId,
        userId: user.userId,
        consentType: dto.consentType,
        granted: dto.granted,
        scopeText: dto.scopeText,
      },
    });
  }

  async uploadDocument(
    user: AuthUserContext,
    caseId: string,
    file: Express.Multer.File,
    description?: string,
  ) {
    await this.assertCaseAccess(user, caseId, 'UPLOAD_DOCUMENT');
    if (!file) throw new BadRequestException('No file uploaded.');
    if (!ALLOWED_UPLOAD_MIMES.has(file.mimetype)) {
      throw new BadRequestException(`Unsupported or unsafe file type: ${file.mimetype}`);
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new BadRequestException('File exceeds maximum allowed size of 10 MB.');
    }

    const cfg = loadAppConfig();
    const storage = await this.resolveStorageConfig();

    const { ciphertext, ivHex, authTagHex } = encryptBufferAes256Gcm(
      file.buffer,
      cfg.fileEncryptionKey,
    );
    const storageKey = `${caseId}_${Date.now()}_${crypto.randomBytes(8).toString('hex')}.enc`;

    if (storage.mode === 's3' && storage.endpoint && storage.accessKey && storage.secretKey) {
      const putRes = await s3SignedRequest(storage, 'PUT', storageKey, ciphertext);
      if (!putRes.ok) {
        throw new BadRequestException(`S3 encrypted upload failed (HTTP ${putRes.status}).`);
      }
    } else {
      fs.mkdirSync(storage.localDir, { recursive: true });
      fs.writeFileSync(path.join(storage.localDir, storageKey), ciphertext);
    }

    const doc = await this.prisma.caseDocument.create({
      data: {
        caseId,
        uploadedById: user.userId,
        originalFileName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        storageKey,
        encryptionIv: ivHex,
        encryptionAuthTag: authTagHex,
        sha256Hash: sha256Hex(file.buffer),
        malwareScanStatus: 'LOCAL_CHECK_PASSED',
        description,
      },
    });

    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      action: 'CASE_DOCUMENT_UPLOADED',
      resourceType: 'CASE_DOCUMENT',
      resourceId: doc.id,
      metadata: { caseId, mimeType: file.mimetype, sizeBytes: file.size },
    });

    return doc;
  }

  async createExpiringDownloadLink(user: AuthUserContext, caseId: string, documentId: string) {
    await this.assertCaseAccess(user, caseId, 'REQUEST_DOCUMENT_LINK');
    const doc = await this.prisma.caseDocument.findFirst({ where: { id: documentId, caseId } });
    if (!doc) throw new NotFoundException('Document not found.');

    const cfg = loadAppConfig();
    const exp = Date.now() + 5 * 60 * 1000; // 5-minute expiry
    const token = signDownloadToken({ documentId: doc.id, userId: user.userId, exp }, cfg.signedUrlSecret);
    return {
      downloadUrl: `${cfg.apiUrl}/api/v1/cases/${caseId}/documents/${documentId}/download?token=${encodeURIComponent(token)}`,
      expiresAt: new Date(exp).toISOString(),
    };
  }

  async downloadDocumentWithToken(caseId: string, documentId: string, token: string) {
    const cfg = loadAppConfig();
    const verified = verifyDownloadToken(token, cfg.signedUrlSecret);
    if (!verified || verified.documentId !== documentId) {
      throw new ForbiddenException('Invalid or expired download link.');
    }

    const doc = await this.prisma.caseDocument.findFirst({ where: { id: documentId, caseId } });
    if (!doc) throw new NotFoundException('Document not found.');

    const storage = await this.resolveStorageConfig();
    let ciphertext: Buffer;
    if (storage.mode === 's3' && storage.endpoint && storage.accessKey && storage.secretKey) {
      const getRes = await s3SignedRequest(storage, 'GET', doc.storageKey);
      if (!getRes.ok) {
        throw new NotFoundException(`Encrypted file payload missing in S3 bucket (HTTP ${getRes.status}).`);
      }
      ciphertext = Buffer.from(await getRes.arrayBuffer());
    } else {
      const filePath = path.join(storage.localDir, doc.storageKey);
      if (!fs.existsSync(filePath)) {
        throw new NotFoundException('Encrypted file payload missing from local vault.');
      }
      ciphertext = fs.readFileSync(filePath);
    }
    const plain = decryptBufferAes256Gcm(
      ciphertext,
      cfg.fileEncryptionKey,
      doc.encryptionIv,
      doc.encryptionAuthTag,
    );

    await this.audit.logCaseAccess({
      caseId,
      userId: verified.userId,
      action: 'DOWNLOAD_DOC',
      reason: doc.originalFileName,
    });

    return { buffer: plain, mimeType: doc.mimeType, fileName: doc.originalFileName };
  }

  async sendMessage(
    user: AuthUserContext,
    caseId: string,
    dto: { bodyText: string; channelType?: string; originalLanguage?: string },
  ) {
    const clientCase = await this.assertCaseAccess(user, caseId, 'SEND_MESSAGE');
    const msg = await this.prisma.message.create({
      data: {
        caseId,
        senderId: user.userId,
        channelType: dto.channelType || 'CLIENT_SUPPORT',
        bodyText: dto.bodyText,
        originalLanguage: dto.originalLanguage || 'en',
      },
      include: { sender: { select: { id: true, profile: { select: { fullName: true } } } } },
    });

    // Privacy-preserving notification (no sensitive legal content in notification body)
    if (clientCase.clientId !== user.userId) {
      await this.prisma.notification.create({
        data: {
          userId: clientCase.clientId,
          title: 'New Protected Case Message',
          safeBody: `You have a new message on case ${clientCase.caseReference}. Sign in to view it securely.`,
          category: 'CASE_MESSAGE',
          relatedEntityId: caseId,
        },
      });
    }
    return msg;
  }

  async requestCaseRecovery(dto: {
    caseReference: string;
    recoveryCode: string;
    newChannel: string;
    newContact: string;
  }) {
    const clientCase = await this.prisma.clientCase.findUnique({
      where: { caseReference: dto.caseReference.trim() },
    });
    if (!clientCase || !clientCase.recoveryCodeHash) {
      throw new ForbiddenException(
        'Case recovery verification failed. A case reference alone cannot grant access.',
      );
    }
    if (sha256Hex(dto.recoveryCode.trim().toUpperCase()) !== clientCase.recoveryCodeHash) {
      throw new ForbiddenException('Invalid recovery verification code.');
    }

    const challenge = await this.prisma.caseRecoveryChallenge.create({
      data: {
        caseId: clientCase.id,
        newChannel: dto.newChannel,
        newContact: dto.newContact,
        status: 'PENDING_VERIFICATION',
        notes: 'Recovery code matched; awaiting human support confirmation before re-linking channel.',
      },
    });
    return {
      challengeId: challenge.id,
      status: challenge.status,
      message: 'Recovery request logged. A human support officer will verify and re-link your access securely.',
    };
  }

  async escalateToHumanSupport(
    user: AuthUserContext,
    caseId: string,
    dto: { riskCategory?: string; severity?: string; reason: string; discreetContactOnly?: boolean },
  ) {
    const clientCase = await this.assertCaseAccess(user, caseId, 'ESCALATE_HUMAN');
    const ticketNum = `JL-SUP-${Date.now().toString().slice(-6)}`;

    const ticket = await this.prisma.supportTicket.create({
      data: {
        ticketNumber: ticketNum,
        countryId: clientCase.countryId,
        caseId,
        createdById: user.userId,
        category: 'HUMAN_ESCALATION',
        priority: dto.severity === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
        subject: `Human Escalation: ${clientCase.caseReference}`,
        description: dto.reason,
      },
    });

    if (dto.riskCategory) {
      await this.prisma.safeguardingRecord.create({
        data: {
          caseId,
          flaggedById: user.userId,
          riskCategory: dto.riskCategory,
          severity: dto.severity || 'HIGH',
          discreetContactOnly: dto.discreetContactOnly ?? true,
          autoReportingBlocked: true,
          notes: dto.reason,
        },
      });
    }

    await this.prisma.clientCase.update({
      where: { id: caseId },
      data: {
        isSeriousCase: true,
        requiresHumanReview: true,
        status: CaseStatus.HUMAN_REVIEW,
      },
    });

    return {
      ticket,
      confidentialityNotice:
        'JusticeLine Africa protects your information and does not automatically report cases to authorities unless legally required. Absolute confidentiality cannot be guaranteed in all statutory circumstances.',
    };
  }
}
