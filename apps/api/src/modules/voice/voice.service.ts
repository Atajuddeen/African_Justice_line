import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import { loadAppConfig } from '@justiceline/config';
import { PrismaService } from '../../common/prisma.service';
import { sha256Hex, verifyTwilioSignature } from '../../common/crypto.util';
import { AiOrchestrationService } from '../ai/ai.service';
import { SettingsService } from '../settings/settings.service';

const MAX_CONCURRENT_CALLS = 25;

@Injectable()
export class VoiceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiOrchestrationService,
    private readonly settings: SettingsService,
  ) {}

  private async resolveTwilioConfig() {
    const cfg = loadAppConfig();
    const db = await this.settings.getDecryptedProviderConfig('TWILIO_VOICE');
    const enabled = db ? db.enabled !== false : true;
    const accountSid = enabled ? (db?.accountSid || cfg.twilio.accountSid) : null;
    const authToken = enabled ? (db?.authToken || cfg.twilio.authToken) : null;
    const phoneNumber = enabled ? (db?.phoneNumber || cfg.twilio.phoneNumber) : null;
    const maxConcurrentCalls = Number(db?.maxConcurrentCalls || MAX_CONCURRENT_CALLS);
    return {
      accountSid,
      authToken,
      phoneNumber,
      maxConcurrentCalls,
      configured: Boolean(accountSid && authToken),
    };
  }

  async getProviderStatus() {
    const tw = await this.resolveTwilioConfig();
    return {
      provider: 'TWILIO_VOICE',
      configured: tw.configured,
      mode: tw.configured ? 'LIVE_CONFIGURED' : 'LOCAL_SIMULATOR_ONLY',
      maxConcurrentCalls: tw.maxConcurrentCalls,
      recordingDefault: false,
      emergencyDisclaimer:
        'Twilio Programmable Voice is NOT an emergency response service. For immediate physical danger, contact local emergency services.',
      nigeriaNote:
        'Do not assume +234 Twilio voice numbers or two-way Nigerian SMS availability without verifying current Twilio inventory and NCC regulatory rules.',
    };
  }

  private async assertConcurrencyCapacity() {
    const activeCount = await this.prisma.callSession.count({
      where: {
        status: { in: ['INITIATED', 'ACTIVE'] },
        expiresAt: { gt: new Date() },
      },
    });
    if (activeCount >= MAX_CONCURRENT_CALLS) {
      throw new ServiceUnavailableException(
        'Voice concurrency limit reached. Call queued / back-pressure active.',
      );
    }
  }

  async handleTwilioWebhook(
    url: string,
    body: Record<string, string>,
    signatureHeader?: string,
  ) {
    const tw = await this.resolveTwilioConfig();
    if (!tw.configured || !tw.authToken) {
      throw new BadRequestException(
        'Twilio is not configured (configure in Master Admin -> Master Settings & APIs or .env). Use /api/v1/voice/simulate for clearly labelled local testing.',
      );
    }
    if (!signatureHeader || !verifyTwilioSignature(tw.authToken, url, body, signatureHeader)) {
      throw new ForbiddenException('Invalid X-Twilio-Signature header.');
    }

    await this.assertConcurrencyCapacity();

    const callSid = body.CallSid || `CA_${crypto.randomBytes(12).toString('hex')}`;
    const fromHash = sha256Hex(body.From || 'unknown');
    const internalSessionId = `JL-CALL-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;

    const session = await this.prisma.callSession.create({
      data: {
        internalSessionId,
        twilioCallSid: callSid,
        callerPhoneHash: fromHash,
        isSimulated: false,
        recordingEnabled: false,
        recordingConsent: false,
        status: 'ACTIVE',
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        events: {
          create: {
            eventType: 'WEBHOOK_CALL_STARTED',
            payload: { callSid, direction: body.Direction || 'inbound' },
          },
        },
      },
    });

    const twiml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<Response>',
      '<Say>Welcome to JusticeLine Africa. This service provides legal information and is not an emergency service or a licensed lawyer. This call is not recorded by default.</Say>',
      '<Gather input="speech dtmf" numDigits="1" timeout="6">',
      '<Say>Press 1 for English, 2 for Hausa, 3 for Yoruba, 4 for Igbo, or 0 for human support.</Say>',
      '</Gather>',
      '</Response>',
    ].join('');

    return { session, twiml };
  }

  /**
   * Clearly labelled LOCAL CALL SIMULATOR for development testing without Twilio credentials.
   * NEVER claims that a real PSTN telephone call occurred.
   */
  async startSimulatedCall(dto: {
    callerLabel?: string;
    preferredLanguage?: string;
    countryId?: string;
  }) {
    await this.assertConcurrencyCapacity();
    const internalSessionId = `SIM-CALL-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const simulatedSid = `SIM_CA_${crypto.randomBytes(8).toString('hex')}`;

    const session = await this.prisma.callSession.create({
      data: {
        internalSessionId,
        twilioCallSid: simulatedSid,
        callerPhoneHash: sha256Hex(dto.callerLabel || 'local-simulator'),
        countryId: dto.countryId ?? null,
        preferredLanguage: dto.preferredLanguage || 'en',
        isSimulated: true,
        recordingEnabled: false,
        recordingConsent: false,
        status: 'ACTIVE',
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        events: {
          create: {
            eventType: 'LOCAL_SIMULATOR_STARTED',
            payload: { notice: 'SIMULATED LOCAL CALL — NOT A REAL TELECOM CALL' },
          },
        },
      },
    });

    return {
      simulationNotice:
        'LOCAL CALL SIMULATOR (TEST MODE): No real Twilio telephone call was placed. Session isolation and legal retrieval are active for local testing.',
      session,
    };
  }

  async handleSimulatedTurn(internalSessionId: string, utterance: string) {
    const session = await this.prisma.callSession.findUnique({
      where: { internalSessionId },
    });
    if (!session) throw new NotFoundException('Call session not found.');
    if (session.status !== 'ACTIVE' || session.expiresAt < new Date()) {
      throw new BadRequestException('Call session is closed or expired.');
    }

    const aiResponse = await this.ai.legalAssist(null, {
      prompt: utterance,
      countryId: session.countryId ?? undefined,
      preferredLanguage: session.preferredLanguage,
      mode: 'CITIZEN_ASSIST',
    });

    await this.prisma.callEvent.create({
      data: {
        callSessionId: session.id,
        eventType: 'SIMULATED_TURN',
        payload: {
          utteranceLength: utterance.length,
          providerStatus: aiResponse.providerStatus,
          urgency: aiResponse.urgencyAssessment,
        },
      },
    });

    return {
      isSimulated: session.isSimulated,
      internalSessionId: session.internalSessionId,
      aiResponse,
    };
  }

  async endCallSession(internalSessionId: string) {
    const session = await this.prisma.callSession.findUnique({ where: { internalSessionId } });
    if (!session) throw new NotFoundException('Call session not found.');
    return this.prisma.callSession.update({
      where: { internalSessionId },
      data: {
        status: 'COMPLETED',
        endedAt: new Date(),
        events: { create: { eventType: 'CALL_DISCONNECTED' } },
      },
    });
  }

  async listRecentSessions() {
    return this.prisma.callSession.findMany({
      include: { events: { orderBy: { createdAt: 'desc' }, take: 5 } },
      orderBy: { startedAt: 'desc' },
      take: 25,
    });
  }
}
