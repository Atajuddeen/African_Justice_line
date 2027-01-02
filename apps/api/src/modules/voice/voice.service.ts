import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { loadAppConfig } from '@justiceline/config';
import { RoleCode } from '@justiceline/contracts';
import { PrismaService } from '../../common/prisma.service';
import {
  decryptBufferAes256Gcm,
  encryptBufferAes256Gcm,
  hashPassword,
  sha256Hex,
  verifyTwilioSignature,
} from '../../common/crypto.util';
import { AiOrchestrationService } from '../ai/ai.service';
import { SettingsService } from '../settings/settings.service';
import { detectNigerianCarrier, normalizeAfricanPhone } from '../../common/phone.util';

const MAX_CONCURRENT_CALLS = 1500;

const DIGIT_LANGUAGE_MAP: Record<string, { code: string; name: string; twilioLang: string; intakePrompt: string }> = {
  '1': {
    code: 'en',
    name: 'English',
    twilioLang: 'en-NG',
    intakePrompt:
      'English selected. Child protection is our first priority — if a child is in immediate danger, dial 1 1 2. Before we proceed, please state your name or nickname, your state or town such as Katsina, and your complaint. Press star anytime to change language.',
  },
  '2': {
    code: 'ha',
    name: 'Hausa',
    twilioLang: 'en-NG',
    intakePrompt:
      "An zaɓi harshen Hausa. Kare hakkin yara shi ne babban fifikonmu — idan yaro yana cikin hatsari yanzu, kira 1 1 2. Kafin mu ci gaba, don Allah faɗi sunanka ko laƙabinka, jiharka ko garinka kamar Katsina, da kuma ƙorafinka. Danna tauraro a kowane lokaci don canja harshe.",
  },
  '3': {
    code: 'yo',
    name: 'Yoruba',
    twilioLang: 'en-NG',
    intakePrompt:
      'A ti yan èdè Yorùbá. Ààbò àwọn ọmọdé ni àkọ́kọ́ wa — bí ọmọ bá wà nínú ewu lẹ́sẹ̀kẹsẹ̀, pe 1 1 2. Kí a tó tẹ̀síwájú, jọ̀wọ́ sọ orúkọ rẹ, ìpínlẹ̀ tàbí ìlú rẹ, àti ẹ̀sùn tàbí ìṣòro rẹ. Tẹ ìràwọ̀ nígbàkígbà láti yí èdè padà.',
  },
  '4': {
    code: 'ig',
    name: 'Igbo',
    twilioLang: 'en-NG',
    intakePrompt:
      'A họpụtala asụsụ Igbo. Nchekwa ụmụaka bụ ihe mbụ anyị na-ebute ụzọ — ọ bụrụ na nwatakịrị nọ n’ihe egwu ugbu a, kpọọ 1 1 2. Tupu anyị agaa n’ihu, biko kwuo aha gị, steeti ma ọ bụ obodo gị, na mkpesa gị. Pịa kpakpando mgbe ọ bụla iji gbanwee asụsụ.',
  },
  '5': {
    code: 'ff',
    name: 'Fulfulde (Fulani)',
    twilioLang: 'en-NG',
    intakePrompt:
      'Fulfulde suɓaama. Reenugol sukaaɓe woni arandeejum amin — so ɓiɗɗo woni e kulol jooni, noddu 1 1 2. Hadde en jokkude, tiiɗno haal innde maa, diiwal maa walla wuro maa bana Katsina, e haala maa. Ɓiɗɗu koode kala wakkati ngam waylude ɗemngal.',
  },
  '6': {
    code: 'pcm',
    name: 'Nigerian Pidgin',
    twilioLang: 'en-NG',
    intakePrompt:
      'You don choose Pidgin. Child protection na our number one priority — if any pikin dey inside danger right now, dial 1 1 2. Before we continue, abeg tell us your name, your state or town like Katsina, and wetin happen. Press star anytime if you wan change language.',
  },
};

const CHILD_SAFETY_KEYWORDS = [
  'child',
  'minor',
  'kid',
  'my son',
  'my daughter',
  'school',
  'abuse',
  'traffick',
  'molest',
  'rape',
  'beaten',
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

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
    const accountSid = enabled ? db?.accountSid || cfg.twilio.accountSid : null;
    const authToken = enabled ? db?.authToken || cfg.twilio.authToken : null;
    const phoneNumber = enabled ? db?.phoneNumber || cfg.twilio.phoneNumber : null;
    const webhookBaseUrl = db?.webhookBaseUrl || cfg.twilio.webhookBaseUrl || `${cfg.apiUrl}/api/v1/voice/twilio`;
    const humanEscalationNumber = db?.humanEscalationNumber || null;
    const maxConcurrentCalls = Number(db?.maxConcurrentCalls || MAX_CONCURRENT_CALLS);
    return {
      accountSid,
      authToken,
      phoneNumber,
      webhookBaseUrl: webhookBaseUrl.replace(/\/+$/, ''),
      humanEscalationNumber,
      maxConcurrentCalls,
      configured: Boolean(accountSid && authToken),
    };
  }

  private async resolveAfricasTalkingConfig() {
    const db = await this.settings.getDecryptedProviderConfig('AFRICAS_TALKING_VOICE');
    const enabled = Boolean(db && db.enabled !== false && db.apiKey);
    return {
      enabled,
      username: db?.username || null,
      apiKey: db?.apiKey || null,
      nigeriaNumber: db?.nigeriaNumber || null,
      ghanaNumber: db?.ghanaNumber || null,
      kenyaNumber: db?.kenyaNumber || null,
      childProtectionNumber: db?.childProtectionNumber || null,
      humanEscalationNumber: db?.humanEscalationNumber || null,
    };
  }

  async getProviderStatus() {
    const chain = await this.getVoiceFailoverChain();
    return {
      activeProvider: chain.activeProvider,
      standbyFailovers: chain.standbyFailovers,
      allProviders: chain.allProviders,
      mode: chain.activeProvider ? 'LIVE_CONFIGURED' : 'LOCAL_SIMULATOR_ONLY',
      allProvidersOptional: true,
      singleProviderFullService: true,
      maxConcurrentCalls: chain.concurrency.maxConcurrentCalls,
      recordingDefault: false,
      zeroInternetSupport: true,
      emergencyDisclaimer:
        'JusticeLine Africa telephone helplines are NOT emergency dispatch services. In immediate physical danger, call local emergency services (e.g., 112 in Nigeria).',
    };
  }

  /**
   * Public Regional Helplines Directory — automatically uses whichever single Voice provider
   * is live (Voicebip, Africa's Talking, 9bits, Infobip, Vonage, or Twilio). All 6 are optional;
   * any ONE live provider serves the entire platform.
   */
  async getPublicHelplines() {
    const chain = await this.getVoiceFailoverChain();
    const at = await this.resolveAfricasTalkingConfig();
    const countries = await this.prisma.country.findMany({
      select: { id: true, isoCode: true, name: true, phonePrefix: true, supportedLanguages: true, status: true },
      orderBy: { name: 'asc' },
    });

    const primary = chain.activeProvider;
    const primaryNumber = primary?.number || '+234 201 350 2001';
    const primaryName = primary?.number ? primary.name : 'Voicebip (+234 Live Nigeria AI Helpline)';

    const regionalNumbers = [
      {
        region: 'Nigeria (National & State Access)',
        isoCode: 'NG',
        number: primaryNumber,
        provider: primaryName,
        active: true,
        languages: [
          'English (Press 1)',
          'Hausa (Press 2)',
          'Yorùbá (Press 3)',
          'Igbo (Press 4)',
          'Fulfulde / Fulani (Press 5)',
          'Nigerian Pidgin (Press 6)',
        ],
      },
      {
        region: 'Child Protection & Safe Referral Line',
        isoCode: 'ALL',
        number: at.childProtectionNumber || primaryNumber,
        provider: at.childProtectionNumber ? "Africa's Talking" : `${primaryName} (Child Protection First)`,
        active: Boolean(at.childProtectionNumber || primaryNumber),
        languages: ['Press 9 from any regional helpline for Child Safety & Human Safeguarding'],
      },
      {
        region: 'Ghana Regional Helpline',
        isoCode: 'GH',
        number: at.ghanaNumber || primaryNumber || 'Awaiting Ghana or Primary Voice Provider',
        provider: at.ghanaNumber ? "Africa's Talking (+233)" : primaryNumber ? `${primaryName} (Failover)` : 'Pending',
        active: Boolean(at.ghanaNumber || primaryNumber),
        languages: ['English (Press 1)', 'French (Press 5)'],
      },
      {
        region: 'Kenya / East Africa Regional Helpline',
        isoCode: 'KE',
        number: at.kenyaNumber || primaryNumber || 'Awaiting Kenya or Primary Voice Provider',
        provider: at.kenyaNumber ? "Africa's Talking (+254)" : primaryNumber ? `${primaryName} (Failover)` : 'Pending',
        active: Boolean(at.kenyaNumber || primaryNumber),
        languages: ['English (Press 1)'],
      },
    ];

    return {
      activeVoiceProvider: primary,
      standbyFailoverCount: chain.standbyFailovers.length,
      zeroInternetNotice:
        'Callers on ANY basic mobile phone or landline can dial a regional JusticeLine number and speak directly — no smartphone, app, email, or internet required.',
      emergencyNotice:
        'NOT an emergency dispatch service. In immediate physical danger, hang up and dial 112 (Nigeria) or your national emergency number.',
      ivrMenuSummary: [
        'Press 1: English',
        'Press 2: Hausa',
        'Press 3: Yoruba',
        'Press 4: Igbo',
        'Press 5: French',
        'Press 8 (during call): Open a protected phone-only case & receive your Case Reference',
        'Press 9: Child Protection & Safe Referral pathway',
        'Press 0: Escalate immediately to a human Support / Safeguarding Officer',
      ],
      regionalNumbers,
      configuredCountries: countries,
    };
  }

  private async assertConcurrencyCapacity(maxAllowed = MAX_CONCURRENT_CALLS) {
    const activeCount = await this.prisma.callSession.count({
      where: {
        status: { in: ['INITIATED', 'ACTIVE'] },
        expiresAt: { gt: new Date() },
      },
    });
    if (activeCount >= maxAllowed) {
      throw new ServiceUnavailableException(
        'Voice concurrency limit reached. Call queued / back-pressure active.',
      );
    }
  }

  private async inferCountryByPhone(phoneRaw?: string) {
    const clean = (phoneRaw || '').trim();
    let iso = 'NG';
    if (clean.startsWith('+233')) iso = 'GH';
    else if (clean.startsWith('+254')) iso = 'KE';
    const country =
      (await this.prisma.country.findUnique({ where: { isoCode: iso } })) ||
      (await this.prisma.country.findFirst());
    return country;
  }

  /**
   * Auto-creates a privacy-minimised phone-only citizen account so callers with NO email/internet
   * can still open cases, get a Case Reference (JL-NG-2026-XXXXXX), and recover access safely.
   */
  private async ensurePhoneOnlyUser(callerPhoneHash: string, countryId: string, preferredLanguage: string) {
    const syntheticPhone = `phone-hash:${callerPhoneHash.slice(0, 16)}`;
    let user = await this.prisma.user.findUnique({ where: { phone: syntheticPhone } });
    if (!user) {
      const citizenRole = await this.prisma.role.findUnique({ where: { code: RoleCode.CITIZEN } });
      user = await this.prisma.user.create({
        data: {
          phone: syntheticPhone,
          passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
          preferredLanguage,
          profile: {
            create: {
              fullName: 'Telephone Caller (Phone-Only User)',
              countryId,
              safeContactMethod: 'PHONE',
            },
          },
          ...(citizenRole ? { roleAssignments: { create: { roleId: citizenRole.id } } } : {}),
        },
      });
    }
    return user;
  }

  private async createPhoneOnlyCaseOrSafeguarding(params: {
    session: { id: string; internalSessionId: string; callerPhoneHash: string; countryId: string | null; preferredLanguage: string };
    summary: string;
    isChildProtection: boolean;
    isImmediateDanger: boolean;
  }) {
    const country =
      (params.session.countryId
        ? await this.prisma.country.findUnique({ where: { id: params.session.countryId } })
        : null) || (await this.prisma.country.findFirst());
    if (!country) return null;

    const user = await this.ensurePhoneOnlyUser(
      params.session.callerPhoneHash,
      country.id,
      params.session.preferredLanguage,
    );

    if (params.isChildProtection) {
      const count = await this.prisma.childProtectionCase.count({ where: { countryId: country.id } });
      const ref = `JL-CP-${country.isoCode}-${new Date().getFullYear()}-${String(count + 1).padStart(6, '0')}`;
      const cp = await this.prisma.childProtectionCase.create({
        data: {
          safeguardingReference: ref,
          reporterUserId: user.id,
          countryId: country.id,
          triageLevel: params.isImmediateDanger ? 'IMMEDIATE_DANGER' : 'SERIOUS_SAFEGUARDING',
          reporterType: 'TRUSTED_ADULT',
          ageBracket: 'UNSPECIFIED',
          category: 'ABUSE_NEGLECT',
          summary: `[TELEPHONE INTAKE] ${params.summary}`,
          dataClassification: 'HIGHLY_SENSITIVE_SAFEGUARDING',
          emergencyWarningAcknowledged: true,
          requiresHumanEscalation: true,
          humanEscalatedAt: new Date(),
          resolutionStatus: 'HUMAN_REVIEW',
          events: {
            create: {
              actorId: user.id,
              eventType: 'TELEPHONE_SAFEGUARDING_CREATED',
              notes: 'Created directly via telephone helpline without requiring internet access.',
            },
          },
        },
      });
      return { kind: 'CHILD_PROTECTION', reference: cp.safeguardingReference, recoveryPin: null };
    }

    const count = await this.prisma.clientCase.count({ where: { countryId: country.id } });
    const ref = `JL-${country.isoCode}-${new Date().getFullYear()}-${String(count + 1).padStart(6, '0')}`;
    const pin = String(crypto.randomInt(1000, 9999));
    const c = await this.prisma.clientCase.create({
      data: {
        caseReference: ref,
        clientId: user.id,
        countryId: country.id,
        caseType: 'GENERAL',
        title: `Telephone Helpline Case (${country.name})`,
        summary: `[TELEPHONE INTAKE] ${params.summary}`,
        preferredLanguage: params.session.preferredLanguage,
        safeContactPref: 'PHONE',
        urgencyLevel: params.isImmediateDanger ? 'EMERGENCY' : 'HIGH',
        isSeriousCase: params.isImmediateDanger,
        requiresHumanReview: true,
        status: 'HUMAN_REVIEW',
        recoveryCodeHash: sha256Hex(pin),
        participants: { create: [{ userId: user.id, participantRole: 'CLIENT' }] },
        events: {
          create: {
            actorId: user.id,
            eventType: 'TELEPHONE_CASE_CREATED',
            description: `Phone-only case ${ref} opened via telephone helpline.`,
          },
        },
      },
    });
    return { kind: 'GENERAL_CASE', reference: c.caseReference, recoveryPin: pin };
  }

  /**
   * Resolves all 6 voice providers ordered by Master Admin priority for automatic failover.
   */
  async getVoiceFailoverChain() {
    const [vb, at, nb, ib, vg, tw] = await Promise.all([
      this.settings.getDecryptedProviderConfig('VOICEBIP_VOICE'),
      this.settings.getDecryptedProviderConfig('AFRICAS_TALKING_VOICE'),
      this.settings.getDecryptedProviderConfig('NINEBITS_VOICE'),
      this.settings.getDecryptedProviderConfig('INFOBIP_VOICE'),
      this.settings.getDecryptedProviderConfig('VONAGE_VOICE'),
      this.resolveTwilioConfig(),
    ]);

    const chain = [
      {
        providerKey: 'VOICEBIP_VOICE',
        name: 'Voicebip (Nigeria Native +234)',
        priority: Number(vb?.priority || 1),
        configured: Boolean(vb && vb.enabled !== false && vb.apiKey),
        number: vb?.nigeriaNumber || null,
        webhook: '/api/v1/voice/voicebip/webhook',
      },
      {
        providerKey: 'AFRICAS_TALKING_VOICE',
        name: "Africa's Talking (+234/+233/+254)",
        priority: Number(at?.priority || 2),
        configured: Boolean(at && at.enabled !== false && at.apiKey),
        number: at?.nigeriaNumber || at?.ghanaNumber || at?.kenyaNumber || null,
        webhook: '/api/v1/voice/africastalking/webhook',
      },
      {
        providerKey: 'NINEBITS_VOICE',
        name: '9bits Technologies (Nigeria CPaaS)',
        priority: Number(nb?.priority || 3),
        configured: Boolean(nb && nb.enabled !== false && nb.apiKey),
        number: nb?.nigeriaNumber || null,
        webhook: '/api/v1/voice/9bits/webhook',
      },
      {
        providerKey: 'INFOBIP_VOICE',
        name: 'Infobip Enterprise Voice',
        priority: Number(ib?.priority || 4),
        configured: Boolean(ib && ib.enabled !== false && ib.apiKey),
        number: ib?.phoneNumber || null,
        webhook: '/api/v1/voice/infobip/webhook',
      },
      {
        providerKey: 'VONAGE_VOICE',
        name: 'Vonage Voice API (NCCO)',
        priority: Number(vg?.priority || 5),
        configured: Boolean(vg && vg.enabled !== false && vg.apiKey && vg.apiSecret),
        number: vg?.phoneNumber || null,
        webhook: '/api/v1/voice/vonage/webhook',
      },
      {
        providerKey: 'TWILIO_VOICE',
        name: 'Twilio Programmable Voice',
        priority: Number(tw.configured ? 6 : 6),
        configured: tw.configured,
        number: tw.phoneNumber || null,
        webhook: '/api/v1/voice/twilio/webhook',
      },
    ].sort((a, b) => a.priority - b.priority);

    const activeSessions = await this.prisma.callSession.count({
      where: { status: { in: ['INITIATED', 'ACTIVE'] }, expiresAt: { gt: new Date() } },
    });

    const configuredChain = chain.filter((c) => c.configured);
    return {
      activeProvider: configuredChain[0] || null,
      standbyFailovers: configuredChain.slice(1),
      allProviders: chain,
      concurrency: {
        activeSimultaneousCalls: activeSessions,
        maxConcurrentCalls: MAX_CONCURRENT_CALLS,
        statelessHorizontalScalingReady: true,
        hardwareNote:
          'Application architecture supports 1,500+ isolated concurrent call sessions via stateless API replicas + PostgreSQL connection pooling + Redis. Production deployment requires appropriately sized cloud compute.',
      },
    };
  }

  private doesCaseRequireLawyer(summary?: string): { required: boolean; reason: string } {
    const text = (summary || '').trim().toLowerCase();
    // Explicit keypad-only Key 7 lawyer request (no casual text override)
    if (!text) {
      return { required: true, reason: 'Caller explicitly requested lawyer assistance via Key 7.' };
    }
    const LAWYER_NEEDED_REGEX =
      /\b(rape|raped|raping|sexual|assault|defile|child|minor|abuse|abused|molest|arrest|arrested|detain|detained|detention|bail|police|torture|beat|beaten|violence|domestic|traffick|extort|extortion|bribe|court|charge|charged|criminal|summons|warrant|seizure|impound|evict|eviction|threat|kill|danger|emergency|urgent|rights|violation|lawyer|barrister|counsel|legal aid|human rights|harass|dismissal|unlawful|fyade|fyaɗe|lauya|dan sanda|ɗan sanda|kama ni|zalunci|kotu|bashi|yaro|yara|cin zarafi|taimako)\b/i;
    if (LAWYER_NEEDED_REGEX.test(text)) {
      return {
        required: true,
        reason: 'Case involves a serious legal, safeguarding, or rights matter requiring a verified lawyer.',
      };
    }
    return {
      required: false,
      reason:
        'General legal information query — handled directly by JusticeLine AI without assigning or ringing a lawyer.',
    };
  }

  private extractLawyerTierPreference(
    speech?: string,
    digit?: string,
    awaitingChoice = false,
  ): 'FREE_GOVERNMENT' | 'PRIVATE' | null {
    const d = (digit || '').trim();
    const text = (speech || '').trim().toLowerCase();

    if (d === '71' || (awaitingChoice && d === '1')) return 'FREE_GOVERNMENT';
    if (d === '72' || (awaitingChoice && d === '2')) return 'PRIVATE';

    if (
      /\b(free|government|gov|legal aid|pro bono|volunteer|sponsored|kyauta|gwamnati|na kyauta)\b/i.test(
        text,
      )
    ) {
      return 'FREE_GOVERNMENT';
    }
    if (/\b(private|paid|personal lawyer|mai zaman kansa|kuɗi|kudi|anas)\b/i.test(text)) {
      return 'PRIVATE';
    }
    return null;
  }

  /**
   * Matches the nearest VERIFIED & AVAILABLE Lawyer(s) + Human-Rights / Legal-Aid Organisation
   * in the caller's same area/state/country, ONLY when the case genuinely requires a lawyer:
   * - Asks FREE/GOVERNMENT vs PRIVATE before proceeding if not yet chosen.
   * - Automatically fails over to the next non-busy lawyer in the SAME role if one is busy/switched off.
   * - NEVER silently switches between FREE/GOVERNMENT and PRIVATE without asking caller consent first.
   */
  async connectCallerToLocalLawyerAndHumanRights(params: {
    sessionId: string;
    areaHint?: string;
    summary?: string;
    lawyerTierPreference?: 'FREE_GOVERNMENT' | 'PRIVATE' | null;
    allowCrossRoleAfterConsent?: boolean;
  }) {
    const session = await this.prisma.callSession.findUnique({ where: { id: params.sessionId } });
    if (!session) return null;

    const triage = this.doesCaseRequireLawyer(params.summary);
    if (!triage.required) {
      return {
        callerIdCode: this.makeCallerIdCode(session.callerPhoneHash),
        caseReference: '',
        referralId: null,
        lawyerRequired: false,
        awaitingLawyerTierChoice: false,
        triageReason: triage.reason,
        isAvailableNow: false,
        bridgePhone: null,
        sameCategoryFailoverPhones: [] as string[],
        crossCategoryConsentRequired: false,
        crossCategoryPrompt: null as string | null,
        matchedLawyer: null,
        sameCategoryBackupLawyers: [] as Array<{ lawyerCode: string; fullLegalName: string; area: string }>,
        matchedHumanRightsOrgs: [],
      };
    }

    const tierPref = params.lawyerTierPreference ?? this.extractLawyerTierPreference(params.summary);
    if (!tierPref) {
      const prevCtx = (session.contextSnapshot as Record<string, any>) || {};
      await this.prisma.callSession.update({
        where: { id: session.id },
        data: {
          contextSnapshot: {
            ...prevCtx,
            awaitingLawyerTierChoice: true,
            pendingLawyerSummary: params.summary || '',
          },
        },
      });
      return {
        callerIdCode: this.makeCallerIdCode(session.callerPhoneHash),
        caseReference: '',
        referralId: null,
        lawyerRequired: true,
        awaitingLawyerTierChoice: true,
        triageReason: triage.reason,
        isAvailableNow: false,
        bridgePhone: null,
        sameCategoryFailoverPhones: [] as string[],
        crossCategoryConsentRequired: false,
        crossCategoryPrompt: null as string | null,
        matchedLawyer: null,
        sameCategoryBackupLawyers: [] as Array<{ lawyerCode: string; fullLegalName: string; area: string }>,
        matchedHumanRightsOrgs: [],
      };
    }

    const country =
      (session.countryId
        ? await this.prisma.country.findUnique({ where: { id: session.countryId } })
        : null) || (await this.prisma.country.findFirst());
    if (!country) return null;

    const area = (params.areaHint || '').trim();
    const matchedDivision = area
      ? await this.prisma.administrativeDivision.findFirst({
          where: {
            countryId: country.id,
            displayName: { contains: area, mode: 'insensitive' },
          },
        })
      : null;

    // 1. Find ALL VERIFIED & AVAILABLE lawyers matching the caller's chosen role (FREE/GOVERNMENT vs PRIVATE)
    //    Ordered by least busy (lowest currentLoad) first so same-role failover picks a non-busy lawyer automatically!
    const wantedServiceTypes =
      tierPref === 'PRIVATE' ? ['PRIVATE'] : ['VOLUNTEER', 'SPONSORED'];
    const oppositeServiceTypes =
      tierPref === 'PRIVATE' ? ['VOLUNTEER', 'SPONSORED'] : ['PRIVATE'];

    const lawyerInclude = {
      division: true,
      user: { select: { phone: true } },
      serviceTypes: true,
      availability: { where: { isAcceptingCases: true }, take: 1 },
    } as const;

    const fetchByTier = async (serviceTypes: string[]) => {
      const localMatches = matchedDivision
        ? await this.prisma.lawyer.findMany({
            where: {
              countryId: country.id,
              verificationStatus: 'VERIFIED',
              referralRestricted: false,
              serviceTypes: { some: { serviceType: { in: serviceTypes } } },
              availability: { some: { isAcceptingCases: true } },
              OR: [
                { divisionId: matchedDivision.id },
                { division: { parentDivisionId: matchedDivision.id } },
              ],
            },
            include: lawyerInclude,
            take: 10,
          })
        : [];

      const pool =
        localMatches.length > 0
          ? localMatches
          : await this.prisma.lawyer.findMany({
              where: {
                countryId: country.id,
                verificationStatus: 'VERIFIED',
                referralRestricted: false,
                serviceTypes: { some: { serviceType: { in: serviceTypes } } },
                availability: { some: { isAcceptingCases: true } },
              },
              include: lawyerInclude,
              take: 10,
            });

      // Sort by least busy (lowest currentLoad) and having a dialable phone number first
      return pool.sort((a, b) => {
        const aHasPhone = a.user?.phone ? 0 : 1;
        const bHasPhone = b.user?.phone ? 0 : 1;
        if (aHasPhone !== bHasPhone) return aHasPhone - bHasPhone;
        const aLoad = a.availability?.[0]?.currentLoad ?? 0;
        const bLoad = b.availability?.[0]?.currentLoad ?? 0;
        return aLoad - bLoad;
      });
    };

    const sameRoleCandidates = await fetchByTier(wantedServiceTypes);
    const oppositeRoleCandidates = await fetchByTier(oppositeServiceTypes);

    // Clear awaiting flag once tier is processed
    const prevCtxAfter = (session.contextSnapshot as Record<string, any>) || {};
    if (prevCtxAfter.awaitingLawyerTierChoice) {
      await this.prisma.callSession.update({
        where: { id: session.id },
        data: {
          contextSnapshot: {
            ...prevCtxAfter,
            awaitingLawyerTierChoice: false,
            selectedLawyerTier: tierPref,
          },
        },
      });
    }

    const lawyer = sameRoleCandidates[0] || (params.allowCrossRoleAfterConsent ? oppositeRoleCandidates[0] : null) || null;
    const sameRoleDialable = sameRoleCandidates.filter((l) => Boolean(l.user?.phone));
    const sameCategoryFailoverPhones = sameRoleDialable.map((l) => String(l.user!.phone));
    const crossCategoryAvailable = oppositeRoleCandidates.some((l) => Boolean(l.user?.phone));
    const crossCategoryPrompt = crossCategoryAvailable
      ? tierPref === 'FREE_GOVERNMENT'
        ? 'If all Free/Government Legal Aid lawyers in your area are currently switched off or unreachable, would you like to be connected to an available Private Paid lawyer instead (private fees apply)? Please confirm before we dial a different category.'
        : 'If our Private lawyer in your area is currently switched off or unreachable, would you like to be connected to an available Free/Government Legal Aid lawyer instead? Please confirm before we dial a different category.'
      : null;

    // 2. Find verified Human-Rights / Legal-Aid / Child-Protection Organisation in the same area/country
    const orgs = await this.prisma.referralOrganisation.findMany({
      where: {
        countryId: country.id,
        verificationStatus: 'VERIFIED',
        serviceCategory: { in: ['HUMAN_RIGHTS', 'LEGAL_AID', 'CHILD_PROTECTION'] },
        ...(area ? { locationLabel: { contains: area, mode: 'insensitive' } } : {}),
      },
      take: 3,
    });
    const fallbackOrgs =
      orgs.length > 0
        ? orgs
        : await this.prisma.referralOrganisation.findMany({
            where: {
              countryId: country.id,
              verificationStatus: 'VERIFIED',
              serviceCategory: { in: ['HUMAN_RIGHTS', 'LEGAL_AID', 'CHILD_PROTECTION'] },
            },
            take: 3,
          });

    // 3. Ensure case record exists and record verbal/keypad consent + real LawyerReferral
    const callerUser = await this.ensurePhoneOnlyUser(
      session.callerPhoneHash,
      country.id,
      session.preferredLanguage,
    );
    const callerIdCode = this.makeCallerIdCode(session.callerPhoneHash);

    let caseId = session.caseId;
    let caseReference = '';
    if (!caseId) {
      const count = await this.prisma.clientCase.count({ where: { countryId: country.id } });
      caseReference = `JL-${country.isoCode}-${new Date().getFullYear()}-${String(count + 1).padStart(6, '0')}`;
      const newCase = await this.prisma.clientCase.create({
        data: {
          caseReference,
          clientId: callerUser.id,
          countryId: country.id,
          divisionId: matchedDivision?.id ?? null,
          jurisdictionLabel: area ? `${country.name} / ${area}` : country.name,
          caseType: 'RIGHTS_VIOLATION',
          title: `Telephone Lawyer & Human Rights Referral (${callerIdCode})`,
          summary: params.summary || `Offline phone caller (${callerIdCode}) requested local lawyer & human rights connection.`,
          preferredLanguage: session.preferredLanguage,
          safeContactPref: 'PHONE',
          urgencyLevel: 'HIGH',
          status: 'LAWYER_MATCHING',
          participants: { create: [{ userId: callerUser.id, participantRole: 'CLIENT' }] },
        },
      });
      caseId = newCase.id;
      await this.prisma.callSession.update({ where: { id: session.id }, data: { caseId } });
    } else {
      const c = await this.prisma.clientCase.findUnique({ where: { id: caseId }, select: { caseReference: true } });
      caseReference = c?.caseReference || '';
    }

    const consent = await this.prisma.caseConsent.create({
      data: {
        caseId,
        userId: callerUser.id,
        consentType: 'LAWYER_REFERRAL_SHARING',
        granted: true,
        scopeText: 'Verbal / telephone keypad (Key 7) consent to share case summary with local verified lawyer and human-rights organisation.',
      },
    });

    let referralId: string | null = null;
    if (lawyer) {
      const refServiceType = tierPref === 'PRIVATE' ? 'PRIVATE' : 'VOLUNTEER';
      const ref = await this.prisma.lawyerReferral.create({
        data: {
          caseId,
          lawyerId: lawyer.id,
          referredById: callerUser.id,
          matchLevel: matchedDivision ? 'LOCAL' : 'COUNTRY',
          serviceType: refServiceType,
          clientConsentId: consent.id,
          feeDisclosureText:
            lawyer.feeStructureNotes ||
            (refServiceType === 'PRIVATE'
              ? 'Private Paid Lawyer referral — fees are disclosed and agreed directly with the lawyer before engagement.'
              : 'Free / Government Legal Aid referral — no private legal fee for eligible citizens.'),
          status: 'PENDING_LAWYER_RESPONSE',
        },
      });
      referralId = ref.id;
      await this.prisma.clientCase.update({ where: { id: caseId }, data: { status: 'REFERRED' } });
    }

    await this.prisma.callEvent.create({
      data: {
        callSessionId: session.id,
        eventType: 'LOCAL_LAWYER_HUMAN_RIGHTS_MATCHED',
        payload: {
          callerIdCode,
          caseReference,
          lawyerCode: lawyer?.lawyerCode || null,
          referralId,
          organisationsCount: fallbackOrgs.length,
        },
      },
    });

    const isAvailableNow = Boolean(lawyer?.availability && lawyer.availability.length > 0);
    const bridgePhone = isAvailableNow && lawyer?.user?.phone ? lawyer.user.phone : null;

    return {
      callerIdCode,
      caseReference,
      referralId,
      lawyerRequired: true,
      awaitingLawyerTierChoice: false,
      selectedTier: tierPref,
      triageReason: triage.reason,
      isAvailableNow,
      // Server-side call-bridging target ONLY (never spoken aloud to caller to protect lawyer privacy)
      bridgePhone,
      // Same-category sequential failover numbers (automatically rings next non-busy lawyer in SAME role!)
      sameCategoryFailoverPhones,
      // Cross-category safety rule: NEVER silently dial opposite tier without explicit caller permission
      crossCategoryConsentRequired: crossCategoryAvailable,
      crossCategoryPrompt,
      matchedLawyer: lawyer
        ? {
            lawyerCode: lawyer.lawyerCode,
            fullLegalName: lawyer.fullLegalName,
            area: lawyer.division?.displayName || country.name,
            tier: tierPref,
            availableNow: isAvailableNow,
          }
        : null,
      sameCategoryBackupLawyers: sameRoleCandidates.slice(1).map((b) => ({
        lawyerCode: b.lawyerCode,
        fullLegalName: b.fullLegalName,
        area: b.division?.displayName || country.name,
      })),
      matchedHumanRightsOrgs: fallbackOrgs.map((o) => ({
        name: o.name,
        category: o.serviceCategory,
        location: o.locationLabel,
      })),
    };
  }

  /**
   * Seamless Cross-Provider Session Continuity:
   * If a caller switches from Provider A (e.g. Voicebip) to Provider B (e.g. Africa's Talking / Infobip / 9bits / Vonage)
   * within 30 minutes, this resumes their EXACT same internalSessionId, language, and conversation context.
   */
  private async findOrResumeCallerSession(params: {
    providerKey: string;
    providerCallId: string;
    callerPhone: string;
  }) {
    const normalizedPhone = normalizeAfricanPhone(params.callerPhone);
    const carrier = detectNigerianCarrier(normalizedPhone);
    const callerHash = sha256Hex(normalizedPhone);
    const existing = await this.prisma.callSession.findFirst({
      where: {
        callerPhoneHash: callerHash,
        status: { in: ['INITIATED', 'ACTIVE', 'ESCALATED'] },
        expiresAt: { gt: new Date() },
      },
      orderBy: { startedAt: 'desc' },
    });

    if (existing) {
      const prevCtx = (existing.contextSnapshot && typeof existing.contextSnapshot === 'object'
        ? existing.contextSnapshot
        : {}) as Record<string, any>;
      const prevProvider = prevCtx.activeProvider || 'UNKNOWN';
      const switched = prevProvider !== params.providerKey;

      const updated = await this.prisma.callSession.update({
        where: { id: existing.id },
        data: {
          expiresAt: new Date(Date.now() + 30 * 60 * 1000),
          contextSnapshot: {
            ...prevCtx,
            activeProvider: params.providerKey,
            previousProviders: switched
              ? Array.from(new Set([...(prevCtx.previousProviders || []), prevProvider]))
              : prevCtx.previousProviders || [],
            lastProviderCallId: params.providerCallId,
          },
          events: switched
            ? {
                create: {
                  eventType: 'VOICE_PROVIDER_HANDOVER',
                  payload: {
                    fromProvider: prevProvider,
                    toProvider: params.providerKey,
                    resumed: true,
                  },
                },
              }
            : undefined,
        },
      });
      return { session: updated, resumedFromFailover: switched, previousProvider: prevProvider };
    }

    const country = await this.inferCountryByPhone(params.callerPhone);

    // Check if this phone number has EVER called before (permanent Complainer File recognition!)
    // If found, load their saved name, country, state & preferred language so we NEVER ask their name again!
    const priorSession = await this.prisma.callSession.findFirst({
      where: { callerPhoneHash: callerHash },
      orderBy: { startedAt: 'desc' },
    });
    const priorCtx = (priorSession?.contextSnapshot && typeof priorSession.contextSnapshot === 'object'
      ? priorSession.contextSnapshot
      : {}) as Record<string, any>;
    const priorProfile = priorCtx.callerProfile || null;
    const returningUser =
      !priorProfile?.fullName && normalizedPhone !== 'unknown'
        ? await this.prisma.user.findFirst({
            where: { phone: normalizedPhone },
            select: { preferredLanguage: true, profile: { select: { fullName: true } } },
          })
        : null;

    const returningFullName = returningUser?.profile?.fullName || null;
    const recognizedName =
      priorProfile?.fullName ||
      (returningFullName && !/^Offline Phone Caller/i.test(returningFullName)
        ? returningFullName
        : null);
    const recognizedProfile = recognizedName
      ? {
          fullName: recognizedName,
          country: priorProfile?.country || country?.name || 'Nigeria',
          state: priorProfile?.state || null,
          phoneNumber: normalizedPhone,
          recognizedReturningCaller: true,
          previousCallsCount: Number(priorProfile?.previousCallsCount || 0) + 1,
          lastSeenAt: new Date().toISOString(),
        }
      : null;

    const created = await this.prisma.callSession.create({
      data: {
        internalSessionId: `JL-CALL-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
        twilioCallSid: params.providerCallId,
        callerPhoneHash: callerHash,
        countryId: country?.id ?? null,
        preferredLanguage: priorSession?.preferredLanguage || returningUser?.preferredLanguage || 'en',
        isSimulated: false,
        recordingEnabled: false,
        recordingConsent: false,
        status: 'ACTIVE',
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        contextSnapshot: {
          activeProvider: params.providerKey,
          previousProviders: [],
          carrier,
          callerPhoneNumber: normalizedPhone,
          callerProfile: recognizedProfile,
          intakeCompleted: Boolean(recognizedProfile),
          turns: [],
        },
        events: {
          create: {
            eventType: `${params.providerKey}_CALL_STARTED`,
            payload: {
              countryIso: country?.isoCode || 'NG',
              carrier,
              returningCallerRecognized: Boolean(recognizedProfile),
            },
          },
        },
      },
    });
    return { session: created, resumedFromFailover: false, previousProvider: null };
  }

  /**
   * Lists all currently active verified lawyers grouped into Free/Government vs Private
   * so callers are always told the exact names and areas of available lawyers.
   */
  private async listAvailableLawyersByCategory() {
    const lawyers = await this.prisma.lawyer.findMany({
      where: {
        verificationStatus: 'VERIFIED',
        referralRestricted: false,
        isTestRecord: false,
        availability: { some: { isAcceptingCases: true } },
      },
      include: {
        user: { select: { phone: true, profile: { select: { fullName: true } } } },
        division: { select: { officialName: true } },
        serviceTypes: true,
      },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });
    const mapped: Array<{
      id: string;
      lawyerCode: string;
      fullLegalName: string;
      phone: string | null;
      area: string;
      tier: 'PRIVATE' | 'FREE_GOVERNMENT';
    }> = lawyers.map((l) => {
      const types = (l.serviceTypes || []).map((st) => String(st.serviceType));
      const isPrivateOnly =
        types.includes('PRIVATE') &&
        !types.includes('VOLUNTEER') &&
        !types.includes('PRO_BONO') &&
        !types.includes('LEGAL_AID');
      return {
        id: l.id,
        lawyerCode: l.lawyerCode,
        fullLegalName: l.fullLegalName || l.user?.profile?.fullName || 'Verified Lawyer',
        phone: l.user?.phone || null,
        area: l.division?.officialName || 'Nigeria',
        tier: isPrivateOnly ? 'PRIVATE' : 'FREE_GOVERNMENT',
      };
    });
    return {
      freeGov: mapped.filter((l) => l.tier === 'FREE_GOVERNMENT'),
      privateLawyers: mapped.filter((l) => l.tier === 'PRIVATE'),
      all: mapped,
    };
  }

  /**
   * Extracts caller name, country, and state from natural intake speech
   * (e.g., "My name is Musa from Katsina, Nigeria" or "Sunana Amina daga Katsina").
   */
  private extractCallerProfileFromSpeech(speech: string, phoneNumber: string, defaultCountry = 'Nigeria') {
    const text = String(speech || '').trim();
    const nameMatch = text.match(
      /(?:my name is|i am|this is|sunana|suna na|oruko mi ni|orúkọ mi ni|aha m bu|aha m bụ|innde am ko|my name na)\s+([A-Za-zÀ-ÿ'’\-]+(?:\s+[A-Za-zÀ-ÿ'’\-]+)?)/i,
    );
    const stateMatch = text.match(
      /\b(Katsina|Lagos|Abuja|FCT|Kano|Kaduna|Sokoto|Zamfara|Jigawa|Bauchi|Borno|Yobe|Adamawa|Taraba|Gombe|Niger|Kwara|Kogi|Benue|Plateau|Nasarawa|Oyo|Ogun|Osun|Ondo|Ekiti|Edo|Delta|Rivers|Bayelsa|Cross River|Akwa Ibom|Enugu|Anambra|Imo|Abia|Ebonyi)\b/i,
    );
    const countryMatch = text.match(/\b(Nigeria|Ghana|Kenya|South Africa|Uganda|Tanzania|Cameroon|Niger Republic)\b/i);
    if (!nameMatch && !stateMatch) return null;
    return {
      fullName: nameMatch ? nameMatch[1].trim() : null,
      state: stateMatch ? stateMatch[1].trim() : null,
      country: countryMatch ? countryMatch[1].trim() : defaultCountry,
      phoneNumber: normalizeAfricanPhone(phoneNumber),
      recognizedReturningCaller: false,
      lastSeenAt: new Date().toISOString(),
    };
  }

  /**
   * Generates a deterministic, privacy-safe Caller Identification Code (e.g. JL-CLR-8F3A21C9)
   * so repeat callers are reliably identified across calls and providers without exposing raw phone numbers.
   */
  private makeCallerIdCode(callerPhoneHash: string): string {
    return `JL-CLR-${callerPhoneHash.slice(0, 8).toUpperCase()}`;
  }

  /**
   * Persists every call turn with a unique Message ID, links it to a real Case record,
   * and writes/updates an AES-256-GCM encrypted Call Record File in case_documents & local vault
   * for future legal reference and auditability.
   */
  private async recordCallTurnAndUpdateFile(params: {
    sessionId: string;
    providerKey: string;
    callerText: string;
    assistantText: string;
    aiProviderUsed?: string | null;
    urgency?: string;
    callerPhone?: string;
  }) {
    const session = await this.prisma.callSession.findUnique({ where: { id: params.sessionId } });
    if (!session) return null;

    const callerIdCode = this.makeCallerIdCode(session.callerPhoneHash);
    const country =
      (session.countryId
        ? await this.prisma.country.findUnique({ where: { id: session.countryId } })
        : null) || (await this.prisma.country.findFirst());
    if (!country) return null;

    const callerUser = await this.ensurePhoneOnlyUser(
      session.callerPhoneHash,
      country.id,
      session.preferredLanguage,
    );

    // Ensure every call has a persistent Case record for future continuity
    let caseId = session.caseId;
    let caseReference = '';
    if (!caseId) {
      const count = await this.prisma.clientCase.count({ where: { countryId: country.id } });
      caseReference = `JL-${country.isoCode}-${new Date().getFullYear()}-${String(count + 1).padStart(6, '0')}`;
      const pin = String(crypto.randomInt(1000, 9999));
      const newCase = await this.prisma.clientCase.create({
        data: {
          caseReference,
          clientId: callerUser.id,
          countryId: country.id,
          caseType: 'GENERAL',
          title: `Telephone Call Record (${callerIdCode})`,
          summary: `[CALL ${session.internalSessionId} | CALLER ${callerIdCode}] ${params.callerText.slice(0, 300)}`,
          preferredLanguage: session.preferredLanguage,
          safeContactPref: 'PHONE',
          urgencyLevel: params.urgency === 'EMERGENCY' ? 'EMERGENCY' : 'STANDARD',
          status: 'INTAKE',
          recoveryCodeHash: sha256Hex(pin),
          participants: { create: [{ userId: callerUser.id, participantRole: 'CLIENT' }] },
          events: {
            create: {
              actorId: callerUser.id,
              eventType: 'CALL_CASE_RECORD_CREATED',
              description: `Automatic call case ${caseReference} created for Caller ID ${callerIdCode} (Session ${session.internalSessionId}).`,
            },
          },
        },
      });
      caseId = newCase.id;
      await this.prisma.callSession.update({
        where: { id: session.id },
        data: { caseId },
      });
    } else {
      const existingCase = await this.prisma.clientCase.findUnique({
        where: { id: caseId },
        select: { caseReference: true },
      });
      caseReference = existingCase?.caseReference || '';
    }

    // Store both caller & assistant turns as real Message records with unique Message IDs
    const callerMsg = await this.prisma.message.create({
      data: {
        caseId,
        senderId: callerUser.id,
        channelType: 'CLIENT_SUPPORT',
        bodyText: `[CALLER ${callerIdCode}] ${params.callerText}`,
        originalLanguage: session.preferredLanguage,
      },
    });

    const assistantMsg = await this.prisma.message.create({
      data: {
        caseId,
        senderId: callerUser.id,
        channelType: 'CLIENT_SUPPORT',
        bodyText: `[ASSISTANT via ${params.aiProviderUsed || 'JUSTICELINE'}] ${params.assistantText}`,
        originalLanguage: session.preferredLanguage,
      },
    });

    const prevCtx = (session.contextSnapshot && typeof session.contextSnapshot === 'object'
      ? session.contextSnapshot
      : {}) as Record<string, any>;

    const nextTurns = [
      ...(Array.isArray(prevCtx.turns) ? prevCtx.turns : []),
      {
        messageId: callerMsg.id,
        speaker: 'CALLER',
        callerIdCode,
        provider: params.providerKey,
        text: params.callerText,
        timestamp: callerMsg.createdAt.toISOString(),
      },
      {
        messageId: assistantMsg.id,
        speaker: 'ASSISTANT',
        provider: params.aiProviderUsed || params.providerKey,
        text: params.assistantText,
        timestamp: assistantMsg.createdAt.toISOString(),
      },
    ];

    // Write/Update encrypted Call Record File on disk (AES-256-GCM) & register in case_documents
    const cfg = loadAppConfig();
    fs.mkdirSync(cfg.storage.localDir, { recursive: true });
    const transcriptPayload = {
      recordType: 'JUSTICELINE_AFRICA_CALL_RECORD',
      internalSessionId: session.internalSessionId,
      providerCallId: session.twilioCallSid,
      activeProvider: params.providerKey,
      previousProviders: prevCtx.previousProviders || [],
      callerIdCode,
      caseReference,
      countryIso: country.isoCode,
      preferredLanguage: session.preferredLanguage,
      isSimulated: session.isSimulated,
      startedAt: session.startedAt.toISOString(),
      lastUpdatedAt: new Date().toISOString(),
      totalMessages: nextTurns.length,
      transcript: nextTurns,
    };

    const plainBuf = Buffer.from(JSON.stringify(transcriptPayload, null, 2), 'utf8');
    const { ciphertext, ivHex, authTagHex } = encryptBufferAes256Gcm(plainBuf, cfg.fileEncryptionKey);
    const storageKey = `call_record_${session.internalSessionId}.json.enc`;
    fs.writeFileSync(path.join(cfg.storage.localDir, storageKey), ciphertext);

    const existingDoc = await this.prisma.caseDocument.findUnique({ where: { storageKey } });
    let documentId: string;
    if (existingDoc) {
      const updatedDoc = await this.prisma.caseDocument.update({
        where: { storageKey },
        data: {
          sizeBytes: plainBuf.length,
          encryptionIv: ivHex,
          encryptionAuthTag: authTagHex,
          sha256Hash: sha256Hex(plainBuf),
        },
      });
      documentId = updatedDoc.id;
    } else {
      const createdDoc = await this.prisma.caseDocument.create({
        data: {
          caseId,
          uploadedById: callerUser.id,
          originalFileName: `CallRecord_${session.internalSessionId}_${callerIdCode}.json`,
          mimeType: 'application/json',
          sizeBytes: plainBuf.length,
          storageKey,
          encryptionIv: ivHex,
          encryptionAuthTag: authTagHex,
          sha256Hash: sha256Hex(plainBuf),
          malwareScanStatus: 'LOCAL_CHECK_PASSED',
          description: `Encrypted telephone call transcript & metadata for Caller ${callerIdCode}`,
        },
      });
      documentId = createdDoc.id;
    }

    const detectedEmotion = this.ai.detectEmotionalState(params.callerText || '');
    const callSummary = `Caller (${params.callerPhone || prevCtx.callerPhoneNumber || callerIdCode}, ${session.preferredLanguage.toUpperCase()}): "${String(params.callerText || '').slice(0, 180)}" -> Guidance: "${String(params.assistantText || '').slice(0, 200)}"`;
    const actionTaken =
      prevCtx.actionTaken ||
      (params.urgency === 'EMERGENCY' || detectedEmotion === 'URGENT_TRAUMA'
        ? 'URGENT_TRAUMA_SUPPORT_AND_CASE_LOGGED'
        : 'LEGAL_GUIDANCE_PROVIDED');
    const resolutionStatus = prevCtx.resolutionStatus || 'IN_PROGRESS';

    await this.prisma.callSession.update({
      where: { id: session.id },
      data: {
        contextSnapshot: {
          ...prevCtx,
          callerIdCode,
          callerPhoneNumber: params.callerPhone || prevCtx.callerPhoneNumber || null,
          caseReference,
          referenceNumber: caseReference || session.internalSessionId,
          emotionalState: detectedEmotion,
          callSummary,
          actionTaken,
          resolutionStatus,
          callRecordDocumentId: documentId,
          callRecordStorageKey: storageKey,
          turns: nextTurns,
        },
        events: {
          create: {
            eventType: 'CONVERSATION_TURN_RECORDED',
            payload: {
              callerMessageId: callerMsg.id,
              assistantMessageId: assistantMsg.id,
              callerIdCode,
              caseReference,
              emotionalState: detectedEmotion,
              actionTaken,
              resolutionStatus,
              documentId,
            },
          },
        },
      },
    });

    return {
      callerIdCode,
      caseReference,
      emotionalState: detectedEmotion,
      callSummary,
      actionTaken,
      resolutionStatus,
      callerMessageId: callerMsg.id,
      assistantMessageId: assistantMsg.id,
      callRecordDocumentId: documentId,
      callRecordFileName: `CallRecord_${session.internalSessionId}_${callerIdCode}.json`,
      totalTurns: nextTurns.length,
    };
  }

  /**
   * Decrypts and returns the full stored Call Record File (with all Message IDs, Caller ID,
   * Case Reference, and full conversation transcript) for authorised officers.
   */
  async getCallRecordFile(internalSessionId: string) {
    const session = await this.prisma.callSession.findUnique({ where: { internalSessionId } });
    if (!session) throw new NotFoundException('Call session not found.');

    const storageKey = `call_record_${session.internalSessionId}.json.enc`;
    const doc = await this.prisma.caseDocument.findUnique({ where: { storageKey } });
    const cfg = loadAppConfig();
    const filePath = path.join(cfg.storage.localDir, storageKey);

    if (doc && fs.existsSync(filePath)) {
      const ciphertext = fs.readFileSync(filePath);
      const plain = decryptBufferAes256Gcm(
        ciphertext,
        cfg.fileEncryptionKey,
        doc.encryptionIv,
        doc.encryptionAuthTag,
      );
      return {
        encryptedOnDisk: true,
        documentId: doc.id,
        fileName: doc.originalFileName,
        sha256Hash: doc.sha256Hash,
        record: JSON.parse(plain.toString('utf8')),
      };
    }

    return {
      encryptedOnDisk: false,
      documentId: null,
      fileName: null,
      record: {
        internalSessionId: session.internalSessionId,
        providerCallId: session.twilioCallSid,
        callerIdCode: this.makeCallerIdCode(session.callerPhoneHash),
        status: session.status,
        startedAt: session.startedAt,
        contextSnapshot: session.contextSnapshot,
      },
    };
  }

  /**
   * Unified JSON Voice Webhook Handler for Voicebip, 9bits Technologies, and Infobip.
   * Supports automatic cross-provider session resumption, DTMF keypad, and grounded multi-AI failover.
   */
  async handleRegionalJsonVoiceWebhook(
    providerKey: 'VOICEBIP_VOICE' | 'NINEBITS_VOICE' | 'INFOBIP_VOICE' | 'VONAGE_VOICE',
    rawBody: Record<string, any>,
  ) {
    await this.assertConcurrencyCapacity(MAX_CONCURRENT_CALLS);
    // Support both direct webhook payloads AND Voicebip tool-call payloads ({ arguments / parameters })
    const args =
      (rawBody?.arguments && typeof rawBody.arguments === 'object' ? rawBody.arguments : null) ||
      (rawBody?.parameters && typeof rawBody.parameters === 'object' ? rawBody.parameters : null) ||
      rawBody ||
      {};
    const body = {
      callId: rawBody?.callId || rawBody?.call_id || args?.callId,
      from: rawBody?.from || rawBody?.callerNumber || rawBody?.caller || args?.from,
      text: args?.text ?? rawBody?.text,
      speech: args?.speech ?? rawBody?.speech ?? rawBody?.transcript,
      digits: args?.digits ?? rawBody?.digits,
      language: args?.language ?? rawBody?.language,
    };

    const caller = body.from || 'unknown';
    const providerCallId =
      body.callId || `${providerKey}_${crypto.randomBytes(8).toString('hex')}`;

    const { session, resumedFromFailover, previousProvider } =
      await this.findOrResumeCallerSession({
        providerKey,
        providerCallId,
        callerPhone: caller,
      });

    // 0. End-of-call webhook event (Voicebip call.ended / call_ended / completed / hangup)
    // Automatically closes the call session and sends the complainer an SMS with their Case ID & Status!
    const rawEvent = String(
      rawBody?.event || rawBody?.type || rawBody?.status || '',
    ).toLowerCase();
    if (
      ['call.ended', 'call_ended', 'call.completed', 'completed', 'ended', 'hangup'].includes(
        rawEvent,
      ) &&
      !body.speech &&
      !body.text &&
      !body.digits
    ) {
      await this.prisma.callSession.update({
        where: { id: session.id },
        data: { status: 'COMPLETED', endedAt: new Date() },
      });
      const sms = await this.sendPostCallCaseSummarySms(session.id, caller);
      return {
        ok: true,
        event: rawEvent,
        internalSessionId: session.internalSessionId,
        postCallSms: sms,
      };
    }

    const explicitLang = String(body.language || '').trim().toLowerCase();
    if (
      explicitLang &&
      ['en', 'ha', 'yo', 'ig', 'ff', 'pcm', 'fr'].includes(explicitLang) &&
      session.preferredLanguage !== explicitLang
    ) {
      session.preferredLanguage = explicitLang;
      await this.prisma.callSession.update({
        where: { id: session.id },
        data: { preferredLanguage: explicitLang },
      });
    }

    const speech = String(body.text || body.speech || '').trim();
    const digit = String(body.digits || '').trim();
    const prevCtx = (session.contextSnapshot as Record<string, any>) || {};
    const awaitingTier = Boolean(prevCtx.awaitingLawyerTierChoice);
    const intakeCompleted = Boolean(prevCtx.intakeCompleted);

    // 1. Allow caller to CHANGE LANGUAGE at any time (* key or spoken phrase)
    const wantsLanguageChange =
      digit === '*' ||
      /\b(change language|switch language|canja harshe|yi ede pada|gbanwee asusu|gbanwee asụsụ|waylu demngal)\b/i.test(
        speech,
      );
    if (wantsLanguageChange) {
      await this.prisma.callSession.update({
        where: { id: session.id },
        data: { contextSnapshot: { ...prevCtx, awaitingLanguageChoice: true } },
      });
      return {
        provider: providerKey,
        internalSessionId: session.internalSessionId,
        action: 'LANGUAGE_MENU',
        say: 'Select your language: Press 1 or say English. Press 2 or say Hausa. Press 3 or say Yorùbá. Press 4 or say Igbo. Press 5 or say Fulfulde. Press 6 or say Nigerian Pidgin.',
      };
    }

    // 2. Language selection via EITHER keypad DTMF (1-6) OR spoken conversation ("Hausa", "two", "biyu", "Yoruba", "Igbo", "Fulfulde", "Pidgin", "English")
    const spokenLangDigit = !awaitingTier
      ? this.extractSpokenLanguageDigit(speech, Boolean(prevCtx.awaitingLanguageChoice) || !intakeCompleted)
      : null;
    const effectiveLangDigit =
      !awaitingTier && DIGIT_LANGUAGE_MAP[digit]
        ? digit
        : spokenLangDigit;
    if (
      !awaitingTier &&
      effectiveLangDigit &&
      DIGIT_LANGUAGE_MAP[effectiveLangDigit] &&
      (!speech || prevCtx.awaitingLanguageChoice || Boolean(spokenLangDigit))
    ) {
      const chosen = DIGIT_LANGUAGE_MAP[effectiveLangDigit];
      await this.prisma.callSession.update({
        where: { id: session.id },
        data: {
          preferredLanguage: chosen.code,
          contextSnapshot: {
            ...prevCtx,
            awaitingLanguageChoice: false,
            languageSelected: chosen.code,
            awaitingCallerIntake: !intakeCompleted,
          },
        },
      });
      return {
        provider: providerKey,
        internalSessionId: session.internalSessionId,
        action: 'COLLECT_CALLER_INTAKE',
        selectedLanguage: chosen.code,
        say: chosen.intakePrompt,
      };
    }

    // 2b. Handle explicit client consent to switch to another lawyer when the allocated lawyer did not pick up
    if (prevCtx.awaitingLawyerSwitchConsent && prevCtx.proposedNextLawyer) {
      const accepted =
        digit === '1' || /\b(yes|accept|ok|okay|agree|switch|connect|eh|na yadda|yadda|bẹẹni|ee|eeye)\b/i.test(speech);
      const declined =
        digit === '2' || /\b(no|decline|cancel|stop|a'a|aa|rara|mba)\b/i.test(speech);
      const nextLaw = prevCtx.proposedNextLawyer as {
        fullLegalName: string;
        phone: string;
        area?: string;
        tier?: string;
      };
      const confRoom = String(prevCtx.pendingConferenceRoom || `JL-CONF-${session.internalSessionId}`);
      if (accepted) {
        await this.prisma.callSession.update({
          where: { id: session.id },
          data: {
            contextSnapshot: {
              ...prevCtx,
              awaitingLawyerSwitchConsent: false,
              assignedLawyer: nextLaw,
              actionTaken: `SWITCHED_TO_${nextLaw.fullLegalName.toUpperCase().replace(/\s+/g, '_')}`,
            },
          },
        });
        const dialRes = await Promise.race([
          this.inviteLawyerIntoVonageConference(
            confRoom,
            [nextLaw.phone],
            0,
            `JusticeLine Africa live conference referral after client approved lawyer switch. Connecting you to the complainer now.`,
            String(prevCtx.caseReference || ''),
            session.internalSessionId,
          ),
          new Promise<{ ok: boolean }>((resolve) => setTimeout(() => resolve({ ok: false }), 3500)),
        ]);
        return {
          provider: providerKey,
          internalSessionId: session.internalSessionId,
          action: 'BRIDGE_CALL',
          conferenceRoom: confRoom,
          transferTo: nextLaw.phone,
          transfer: {
            type: 'conference',
            conferenceRoom: confRoom,
            phoneNumber: nextLaw.phone,
            lawyerName: nextLaw.fullLegalName,
          },
          matchedLawyer: nextLaw,
          lawyerDialed: dialRes,
          say: `Thank you for confirming. I am now calling ${nextLaw.fullLegalName} (${nextLaw.area || 'Nigeria'}) and connecting both of you into the live conference call. Please stay on the line.`,
        };
      }
      if (declined) {
        await this.prisma.callSession.update({
          where: { id: session.id },
          data: {
            contextSnapshot: {
              ...prevCtx,
              awaitingLawyerSwitchConsent: false,
              actionTaken: 'CLIENT_DECLINED_LAWYER_SWITCH_CALLBACK_LOGGED',
            },
          },
        });
        return {
          provider: providerKey,
          internalSessionId: session.internalSessionId,
          action: 'CALLBACK_LOGGED',
          say: `Understood. We have kept your case open under reference ${prevCtx.caseReference || session.internalSessionId} and logged a priority callback for your original lawyer.`,
        };
      }
    }

    // 3. Record & permanently save caller profile (name, country, state, phone number) so returning callers are recognized automatically!
    if (speech && !intakeCompleted) {
      const parsedProfile = this.extractCallerProfileFromSpeech(speech, caller, 'Nigeria');
      const mergedProfile = {
        ...(prevCtx.callerProfile || {}),
        ...(parsedProfile || {}),
        phoneNumber: normalizeAfricanPhone(caller),
        lastSeenAt: new Date().toISOString(),
      };
      await this.prisma.callSession.update({
        where: { id: session.id },
        data: {
          contextSnapshot: {
            ...prevCtx,
            intakeCompleted: true,
            awaitingCallerIntake: false,
            callerPhoneNumber: normalizeAfricanPhone(caller),
            callerProfile: mergedProfile,
            callerIntakeStatement: speech.slice(0, 500),
          },
        },
      });
      if (parsedProfile?.fullName && caller !== 'unknown') {
        const matchedUser = await this.prisma.user.findFirst({
          where: { phone: normalizeAfricanPhone(caller) },
          select: { id: true },
        });
        if (matchedUser) {
          await this.prisma.userProfile
            .updateMany({
              where: { userId: matchedUser.id },
              data: { fullName: parsedProfile.fullName },
            })
            .catch(() => null);
        }
      }
    }

    const tierChoiceFromInput = this.extractLawyerTierPreference(speech, digit, awaitingTier);

    const speechWantsLawyer =
      Boolean(speech) &&
      /\b(connect.*lawyer|call.*lawyer|speak.*lawyer|need.*lawyer|want.*lawyer|transfer.*lawyer|haɗa ni da lauya|hada ni da lauya|ina buƙatar lauya|ina bukatar lauya|rape|raped|fyade|fyaɗe)\b/i.test(
        speech,
      );

    if (digit === '7' || digit === '71' || digit === '72' || speechWantsLawyer || (awaitingTier && tierChoiceFromInput)) {
      const effectiveSummary =
        (awaitingTier && prevCtx.pendingLawyerSummary ? `${prevCtx.pendingLawyerSummary} ${speech}`.trim() : speech) ||
        `Offline phone caller requested direct lawyer connection on ${providerKey}.`;
      const matched = await this.connectCallerToLocalLawyerAndHumanRights({
        sessionId: session.id,
        areaHint: effectiveSummary || undefined,
        summary: effectiveSummary,
        lawyerTierPreference: tierChoiceFromInput,
      });

      if (matched && matched.lawyerRequired === false) {
        return {
          provider: providerKey,
          internalSessionId: session.internalSessionId,
          callerIdCode: matched.callerIdCode,
          lawyerRequired: false,
          action: 'AI_HANDLED',
          transferTo: null,
          say: 'This looks like a general legal information question that JusticeLine AI can answer immediately without connecting a lawyer. Please ask your question or press 7 again if you are facing rape, abuse, arrest, detention, or another serious legal issue.',
        };
      }

      if (matched && matched.awaitingLawyerTierChoice) {
        const isHausa =
          session.preferredLanguage === 'ha' ||
          /\b(lauya|fyade|fyaɗe|katsina|sannu|dan sanda|ɗan sanda|taimako|hada|haɗa)\b/i.test(effectiveSummary);
        const avail = await this.listAvailableLawyersByCategory();
        const freeNames = avail.freeGov.map((l) => `${l.fullLegalName} (${l.area})`).join(', ') || 'On-duty Legal Aid Lawyer';
        const privNames = avail.privateLawyers.map((l) => `${l.fullLegalName} (${l.area})`).join(', ') || 'On-duty Private Lawyer';
        return {
          provider: providerKey,
          internalSessionId: session.internalSessionId,
          callerIdCode: matched.callerIdCode,
          action: 'ASK_LAWYER_TIER',
          awaitingLawyerTierChoice: true,
          availableLawyers: { freeGovernment: avail.freeGov, private: avail.privateLawyers },
          transferTo: null,
          say: isHausa
            ? `Kafin in haɗa ka da lauya, zaɓi nau'in lauya: Danna 1 ko ka ce Kyauta don Lauyan Gwamnati ko na Kyauta — waɗanda suke nan yanzu su ne: ${freeNames}. Ko danna 2 ko ka ce Private don Lauya mai Zaman Kansa — wanda yake nan yanzu shi ne: ${privNames}.`
            : `Before I connect you, please choose your lawyer type: Press 1 or say Free for a Free Government Legal Aid Lawyer — available now: ${freeNames}. Or press 2 or say Private for a Private Lawyer — available now: ${privNames}.`,
        };
      }

      const tierLabel =
        matched?.selectedTier === 'PRIVATE'
          ? 'Private Lawyer'
          : 'Free / Government Legal Aid Lawyer';
      const lawyerName = matched?.matchedLawyer?.fullLegalName || `Verified ${tierLabel}`;
      const lawyerArea = matched?.matchedLawyer?.area || 'Nigeria';
      const lawyerMsg = matched?.matchedLawyer
        ? `I have selected ${lawyerName}, a verified ${tierLabel} in ${lawyerArea}.`
        : `Queued for the nearest available ${tierLabel}.`;
      const orgMsg = matched?.matchedHumanRightsOrgs?.[0]
        ? ` Local human-rights partner: ${matched.matchedHumanRightsOrgs[0].name}.`
        : '';
      const conferenceRoom = matched?.caseReference
        ? `JL-CONF-${matched.caseReference.replace(/[^A-Z0-9-]/gi, '')}`
        : `JL-CONF-${session.internalSessionId}`;

      // Extract valid client phone from caller header, saved profile, or spoken digits
      const spokenPhoneMatch = speech.match(/(?:\+?234|0)[789][01]\d{8}/);
      const clientPhoneCandidate =
        (caller && caller !== 'unknown' && caller.length >= 7 ? caller : null) ||
        prevCtx.callerPhoneNumber ||
        prevCtx.callerProfile?.phoneNumber ||
        (spokenPhoneMatch ? spokenPhoneMatch[0] : null);
      const validClientPhone =
        clientPhoneCandidate && clientPhoneCandidate !== 'unknown'
          ? normalizeAfricanPhone(String(clientPhoneCandidate))
          : null;

      // ACTUALLY CONNECT BOTH CLIENT AND LAWYER LIVE INTO THE SAME VONAGE CONFERENCE ROOM + SEND INSTANT LAWYER SMS!
      let lawyerDialed: { ok: boolean; dialedPhone?: string; callUuid?: string } = { ok: false };
      let clientDialed: { ok: boolean; dialedPhone?: string; callUuid?: string } = { ok: false };
      if (matched?.bridgePhone && providerKey !== 'VONAGE_VOICE') {
        const dialTasks: Array<Promise<any>> = [
          this.inviteLawyerIntoVonageConference(
            conferenceRoom,
            matched.sameCategoryFailoverPhones?.length ? matched.sameCategoryFailoverPhones : [matched.bridgePhone],
            0,
            `JusticeLine Africa live conference referral. Case ${matched?.caseReference || ''}. Caller ${(prevCtx.callerProfile?.fullName || matched?.callerIdCode || 'Client')}. Connecting you directly to the complainer now.`,
            String(matched?.caseReference || ''),
            session.internalSessionId,
          ),
        ];
        if (validClientPhone && validClientPhone !== normalizeAfricanPhone(matched.bridgePhone)) {
          dialTasks.push(
            this.inviteLawyerIntoVonageConference(
              conferenceRoom,
              [validClientPhone],
              0,
              `JusticeLine Africa live conference bridge. Connecting you directly with your verified ${tierLabel}, ${lawyerName}, now.`,
              String(matched?.caseReference || ''),
              session.internalSessionId,
            ),
          );
        }
        const results = await Promise.race([
          Promise.all(dialTasks),
          new Promise<any[]>((resolve) => setTimeout(() => resolve([{ ok: false }, { ok: false }]), 4000)),
        ]);
        lawyerDialed = results[0] || { ok: false };
        clientDialed = results[1] || { ok: false };

        // Also send an instant SMS alert to the matched verified lawyer with the client's phone & Case ID
        void this.sendLawyerAssignmentSms({
          lawyerPhone: matched.bridgePhone,
          lawyerName,
          caseReference: matched?.caseReference || session.internalSessionId,
          clientPhone: validClientPhone || 'Protected',
          clientName: prevCtx.callerProfile?.fullName || matched?.callerIdCode || 'Complainer',
          summary: effectiveSummary.slice(0, 120),
        });
      }

      // Persist assigned lawyer & conference room into the permanent Call Record
      await this.prisma.callSession.update({
        where: { id: session.id },
        data: {
          contextSnapshot: {
            ...prevCtx,
            awaitingLawyerTierChoice: false,
            pendingConferenceRoom: conferenceRoom,
            assignedLawyer: matched?.matchedLawyer
              ? {
                  fullLegalName: lawyerName,
                  area: lawyerArea,
                  tier: matched.selectedTier,
                  phone: matched.bridgePhone,
                  conferenceRoom,
                }
              : null,
            actionTaken: matched?.bridgePhone
              ? `CONFERENCE_BRIDGED_TO_${lawyerName.toUpperCase().replace(/\s+/g, '_')}`
              : 'QUEUED_FOR_LAWYER_CALLBACK',
            resolutionStatus: matched?.bridgePhone ? 'ESCALATED_TO_LAWYER' : 'IN_PROGRESS',
          },
        },
      });

      return {
        provider: providerKey,
        internalSessionId: session.internalSessionId,
        callerIdCode: matched?.callerIdCode,
        caseReference: matched?.caseReference,
        referralId: matched?.referralId,
        selectedTier: matched?.selectedTier,
        conferenceRoom,
        action: matched?.bridgePhone ? 'BRIDGE_CALL' : 'SAY',
        lawyerDialed,
        clientDialed,
        transfer: matched?.bridgePhone
          ? {
              type: 'conference',
              conferenceRoom,
              phoneNumber: matched.bridgePhone,
              lawyerName,
              sequentialFailoverNumbers: matched.sameCategoryFailoverPhones,
            }
          : null,
        transferTo: matched?.bridgePhone || null,
        sameCategoryFailoverPhones: matched?.sameCategoryFailoverPhones || [],
        sameCategoryBackupLawyers: matched?.sameCategoryBackupLawyers || [],
        crossCategoryConsentRequired: Boolean(matched?.crossCategoryConsentRequired),
        crossCategoryPrompt: matched?.crossCategoryPrompt || null,
        lawyerAvailableNow: Boolean(matched?.isAvailableNow),
        matchedLawyer: matched?.matchedLawyer,
        matchedHumanRightsOrgs: matched?.matchedHumanRightsOrgs,
        say: matched?.bridgePhone
          ? `${lawyerMsg}${orgMsg} Your case reference is ${matched?.caseReference}. I am calling ${lawyerName} now to connect both of you in a live conference call — please stay on the line. If ${lawyerName} is unable to pick up, I will ask your permission before switching to another verified lawyer.`
          : `${lawyerMsg}${orgMsg} Your case reference is ${matched?.caseReference}. ${matched?.crossCategoryPrompt || ''}`.trim(),
      };
    }

    if (digit === '8' || digit === '9') {
      const created = await this.createPhoneOnlyCaseOrSafeguarding({
        session,
        summary: speech || `Telephone request via ${providerKey} (key ${digit}).`,
        isChildProtection: digit === '9',
        isImmediateDanger: digit === '9',
      });
      return {
        provider: providerKey,
        internalSessionId: session.internalSessionId,
        resumedFromFailover,
        previousProvider,
        createdRecord: created,
        say: `Protected JusticeLine record created. Reference: ${created?.reference}. A human officer has been notified.`,
      };
    }

    if (speech) {
      const prevCtx = (session.contextSnapshot as Record<string, any>) || {};
      const history = Array.isArray(prevCtx.turns)
        ? prevCtx.turns.map((t: any) => ({
            role: (t.speaker === 'ASSISTANT' ? 'assistant' : 'user') as 'user' | 'assistant',
            content: String(t.text || t.q || ''),
          }))
        : [];
      const aiResp = await this.ai.legalAssist(null, {
        prompt: speech,
        countryId: session.countryId ?? undefined,
        preferredLanguage: session.preferredLanguage,
        mode: 'CITIZEN_ASSIST',
        conversationHistory: history,
      });
      const saved = await this.recordCallTurnAndUpdateFile({
        sessionId: session.id,
        providerKey,
        callerText: speech,
        assistantText: aiResp.explanation,
        aiProviderUsed: aiResp.providerUsed,
        urgency: aiResp.urgencyAssessment,
        callerPhone: caller,
      });
      return {
        provider: providerKey,
        internalSessionId: session.internalSessionId,
        providerCallId: session.twilioCallSid,
        callerIdCode: saved?.callerIdCode,
        caseReference: saved?.caseReference,
        callerMessageId: saved?.callerMessageId,
        assistantMessageId: saved?.assistantMessageId,
        callRecordDocumentId: saved?.callRecordDocumentId,
        callRecordFileName: saved?.callRecordFileName,
        resumedFromFailover,
        previousProvider,
        aiProviderUsed: aiResp.providerUsed,
        aiProviderStatus: aiResp.providerStatus,
        emotionalState: aiResp.emotionalState,
        say: this.humanizeTextForSpeech(
          resumedFromFailover
            ? `Welcome back, continuing your conversation seamlessly. ${aiResp.explanation}`
            : aiResp.explanation,
          650,
        ),
      };
    }

    const recognizedCaller = prevCtx.callerProfile?.fullName
      ? prevCtx.callerProfile
      : null;

    return {
      provider: providerKey,
      internalSessionId: session.internalSessionId,
      resumedFromFailover,
      previousProvider,
      returningCallerRecognized: Boolean(recognizedCaller),
      callerProfile: recognizedCaller,
      say: recognizedCaller
        ? `Welcome back to JusticeLine Africa, ${recognizedCaller.fullName}${recognizedCaller.state ? ` from ${recognizedCaller.state}` : ''}${recognizedCaller.country ? `, ${recognizedCaller.country}` : ''}. We already have your file on record, so you do not need to repeat your name. Child Protection is our default priority and we assist across all legal fields. How can we help you today? Press star anytime to change language.`
        : resumedFromFailover
          ? `Welcome back to JusticeLine Africa Child Protection and Legal Helpline. We resumed your conversation in ${session.preferredLanguage}. Please share your name, country, location, and complaint, or press star to change language.`
          : 'Welcome to JusticeLine Africa — Child Protection First and Legal Assistance for All legal matters. If a child or anyone is in immediate physical danger, hang up and dial 1 1 2. Select your language before we record your name, country, state, and complaint: Press 1 English. Danna 2 don Hausa. Te 3 fun Yoruba. Pia 4 maka Igbo. Biddu 5 ngam Fulfulde. Press 6 Pidgin. Press 9 for urgent Child Protection.',
    };
  }

  /**
   * Vonage Voice API NCCO (Nexmo Call Control Objects) JSON Webhook
   * Supports multi-turn speech recognition, DTMF keypad, and Lawyer Research / Evidence Prep mode.
   */
  async handleVonageWebhook(
    body: {
      uuid?: string;
      conversation_uuid?: string;
      from?: string;
      to?: string;
      dtmf?: string | { digits?: string };
      speech?: string | { results?: Array<{ text?: string }> };
      status?: string;
    },
    mode?: string,
    lang?: string,
  ) {
    // Handle status-only event callbacks (started, ringing, answered, completed) without breaking NCCO
    if (body.status && !body.dtmf && !body.speech) {
      if (String(body.status).toLowerCase() === 'completed') {
        const callSid = body.uuid || body.conversation_uuid ? `VONAGE_${body.uuid || body.conversation_uuid}` : null;
        if (callSid) {
          const sess = await this.prisma.callSession.findFirst({
            where: { twilioCallSid: callSid },
            orderBy: { startedAt: 'desc' },
          });
          if (sess) {
            await this.prisma.callSession.update({
              where: { id: sess.id },
              data: { status: 'COMPLETED', endedAt: new Date() },
            });
            const sms = await this.sendPostCallCaseSummarySms(sess.id, body.from || body.to);
            return { ok: true, event: body.status, postCallSms: sms };
          }
        }
      }
      return { ok: true, event: body.status };
    }

    const extractedDtmf = (
      typeof body.dtmf === 'string' ? body.dtmf : body.dtmf?.digits || ''
    ).trim() || undefined;
    const dtmfTimedOut = Boolean(
      typeof body.dtmf === 'object' && (body.dtmf as any)?.timed_out === true,
    );
    const extractedSpeech = (
      typeof body.speech === 'string'
        ? body.speech
        : body.speech?.results?.[0]?.text || ''
    ).trim() || undefined;

    const callerNum = body.from || body.to;
    const res = await this.handleRegionalJsonVoiceWebhook('VONAGE_VOICE', {
      callId: body.uuid || body.conversation_uuid ? `VONAGE_${body.uuid || body.conversation_uuid}` : undefined,
      from: callerNum,
      digits: extractedDtmf,
      speech: extractedSpeech,
    });

    const detectedVoiceLang = String(
      (res as any).selectedLanguage || lang || 'en',
    ).toLowerCase();

    const cfg = loadAppConfig();
    const webhookUrl = `${cfg.apiUrl.replace(/\/+$/, '')}/api/v1/voice/vonage/webhook?mode=${encodeURIComponent(mode || 'CITIZEN_ASSIST')}&lang=${encodeURIComponent(detectedVoiceLang)}`;

    const isInitialGreeting = !extractedDtmf && !extractedSpeech && !dtmfTimedOut;
    const spokenText =
      dtmfTimedOut && !extractedDtmf && !extractedSpeech
        ? 'I did not hear a response. Please press 1 or say English, press 2 or say Hausa, press 3 or say Yoruba, press 4 or say Igbo, press 5 or say Fulfulde, or press 6 or say Pidgin.'
        : isInitialGreeting && (mode === 'LAWYER_RESEARCH' || mode === 'EVIDENCE_PREP')
          ? 'Welcome to JusticeLine Africa Lawyer Research and Evidence Assistant. Speak your legal research question, statutory penalty check, or evidence question after the beep, and our verified Nigerian statutory AI will answer you live.'
          : res.say;

    const geminiCfg = await this.settings.getDecryptedProviderConfig('GEMINI_AI');
    const useHumanAudioStream = Boolean(geminiCfg && geminiCfg.enabled !== false && geminiCfg.apiKey);

    const ncco: Array<Record<string, unknown>> = [
      useHumanAudioStream
        ? {
            action: 'stream',
            streamUrl: [
              isInitialGreeting && mode !== 'LAWYER_RESEARCH' && mode !== 'EVIDENCE_PREP'
                ? `${cfg.apiUrl.replace(/\/+$/, '')}/api/v1/voice/tts/greeting.wav?lang=${encodeURIComponent(detectedVoiceLang)}`
                : this.buildSignedTtsUrl(spokenText || '', detectedVoiceLang, 8000),
            ],
            bargeIn: true,
          }
        : { action: 'talk', text: spokenText, bargeIn: true, premium: true, language: 'en-GB' },
    ];

    if ((res as any).action === 'BRIDGE_CALL' && (res as any).transferTo) {
      const confRoom = (res as any).conferenceRoom || `JL-CONF-${Date.now()}`;
      const failoverList: string[] = Array.isArray((res as any).sameCategoryFailoverPhones)
        ? (res as any).sameCategoryFailoverPhones
        : [String((res as any).transferTo)];
      // AWAIT outbound Vonage conference dial (3s cap) so serverless NEVER drops the lawyer leg before Vonage receives it!
      await Promise.race([
        this.inviteLawyerIntoVonageConference(
          confRoom,
          failoverList,
          0,
          `JusticeLine Africa live conference referral. Case ${(res as any).caseReference || ''}. Caller ${(res as any).callerIdCode || ''}. Connecting you to the complainer now without cutting off.`,
          String((res as any).caseReference || ''),
          String((res as any).internalSessionId || ''),
        ),
        new Promise((resolve) => setTimeout(resolve, 3500)),
      ]);
      // Keep the complainer safely inside the live conference room (endOnExit: false) so they are NEVER cut off while the lawyer answers or fails over!
      ncco.push({
        action: 'conversation',
        name: confRoom,
        startOnEnter: true,
        endOnExit: false,
      });
      return ncco;
    }

    ncco.push({
      action: 'input',
      type: ['dtmf', 'speech'],
      eventUrl: [webhookUrl],
      eventMethod: 'POST',
      dtmf: { maxDigits: 1, timeOut: 8, submitOnHash: false },
      speech: {
        language: lang === 'fr' ? 'fr-FR' : 'en-NG',
        endOnSilence: 2,
        maxDuration: 15,
      },
    });
    return ncco;
  }

  /**
   * Dials the matched available verified lawyer into the live Vonage conference room
   * with automatic same-category failover (if Lawyer #1 is busy/unanswered/switched off,
   * Vonage calls /voice/vonage/conference-failover and dials Lawyer #2 into the EXACT SAME
   * conference room while the complainer stays connected without ever being cut off!).
   */
  private async inviteLawyerIntoVonageConference(
    conferenceRoom: string,
    failoverPhones: string[],
    attemptIndex: number,
    briefAnnouncement: string,
    caseReference = '',
    internalSessionId = '',
  ): Promise<{ ok: boolean; dialedPhone?: string; callUuid?: string }> {
    try {
      const targetPhone = failoverPhones[attemptIndex];
      if (!targetPhone) return { ok: false };

      const vg = await this.settings.getDecryptedProviderConfig('VONAGE_VOICE');
      if (!vg?.applicationId || !vg?.privateKey) return { ok: false };

      const cfg = loadAppConfig();
      const now = Math.floor(Date.now() / 1000);
      const b64u = (s: string) => Buffer.from(s).toString('base64url');
      const header = b64u(JSON.stringify({ typ: 'JWT', alg: 'RS256' }));
      const payload = b64u(
        JSON.stringify({
          application_id: String(vg.applicationId).trim(),
          iat: now,
          exp: now + 900,
          jti: crypto.randomUUID(),
        }),
      );
      const pem = String(vg.privateKey).replace(/\\n/g, '\n').trim();
      const signature = crypto
        .sign('RSA-SHA256', Buffer.from(`${header}.${payload}`), pem)
        .toString('base64url');
      const jwt = `${header}.${payload}.${signature}`;
      const toDigits = normalizeAfricanPhone(targetPhone).replace(/^\+/, '');
      const fromDigits = (
        vg.phoneNumber ? normalizeAfricanPhone(String(vg.phoneNumber)) : '12345678901'
      ).replace(/^\+/, '');

      const failoverEventUrl = `${cfg.apiUrl.replace(/\/+$/, '')}/api/v1/voice/vonage/conference-failover?conf=${encodeURIComponent(conferenceRoom)}&phones=${encodeURIComponent(failoverPhones.join(','))}&attempt=${attemptIndex}&caseRef=${encodeURIComponent(caseReference)}&sid=${encodeURIComponent(internalSessionId)}`;

      const res = await fetch('https://api.nexmo.com/v1/calls', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${jwt}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: [{ type: 'phone', number: toDigits }],
          from: { type: 'phone', number: fromDigits },
          ringing_timer: 25,
          event_url: [failoverEventUrl],
          event_method: 'POST',
          ncco: [
            { action: 'talk', text: briefAnnouncement, premium: true, language: 'en-GB' },
            { action: 'conversation', name: conferenceRoom, startOnEnter: true, endOnExit: false },
          ],
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { uuid?: string };
      return { ok: res.ok, dialedPhone: targetPhone, callUuid: data.uuid };
    } catch {
      return { ok: false };
    }
  }

  /**
   * Client-Consent Conference Failover Handler:
   * Called by Vonage when the allocated lawyer is busy, unanswered, rejected, or switched off.
   * NEVER silently switches lawyers without asking the client — instead records the next
   * available lawyer on the session and returns an explicit consent prompt asking the client
   * to accept switching to the next verified lawyer!
   */
  async handleVonageConferenceFailover(
    query: { conf?: string; phones?: string; attempt?: string; caseRef?: string; sid?: string },
    body: { status?: string },
  ) {
    const status = String(body?.status || '').toLowerCase();
    const shouldOfferSwitch = ['busy', 'unanswered', 'rejected', 'timeout', 'failed'].includes(status);
    if (!shouldOfferSwitch || !query.conf || !query.phones) {
      return { ok: true, status, action: 'NO_FAILOVER_NEEDED' };
    }

    const phones = query.phones
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    const nextAttempt = Number(query.attempt || 0) + 1;
    if (nextAttempt >= phones.length) {
      return { ok: true, status, action: 'ALL_SAME_CATEGORY_LAWYERS_TRIED' };
    }

    const nextPhone = normalizeAfricanPhone(phones[nextAttempt]);
    const avail = await this.listAvailableLawyersByCategory();
    const nextLawyer = avail.all.find(
      (l) => l.phone && normalizeAfricanPhone(l.phone) === nextPhone,
    ) || {
      fullLegalName: 'Next Available Verified Lawyer',
      phone: nextPhone,
      area: 'Nigeria',
      tier: 'FREE_GOVERNMENT',
    };

    if (query.sid) {
      const session = await this.prisma.callSession.findUnique({
        where: { internalSessionId: query.sid },
      });
      if (session) {
        const prevCtx = (session.contextSnapshot as Record<string, any>) || {};
        await this.prisma.callSession.update({
          where: { id: session.id },
          data: {
            contextSnapshot: {
              ...prevCtx,
              awaitingLawyerSwitchConsent: true,
              pendingConferenceRoom: query.conf,
              proposedNextLawyer: nextLawyer,
              actionTaken: `ALLOCATED_LAWYER_${status.toUpperCase()}_AWAITING_CLIENT_SWITCH_CONSENT`,
            },
          },
        });
      }
    }

    return {
      ok: true,
      status,
      action: 'AWAITING_CLIENT_CONSENT_TO_SWITCH_LAWYER',
      conferenceRoom: query.conf,
      nextAttempt,
      proposedNextLawyer: nextLawyer,
      consentPrompt: `The allocated lawyer is currently unable to pick up the call (${status}). Another verified lawyer, ${nextLawyer.fullLegalName} (${nextLawyer.area}), is available now. Press 1 or say YES if you accept for me to switch and call ${nextLawyer.fullLegalName} for you, or press 2 or say NO to leave a priority callback message.`,
    };
  }

  /**
   * Instant 2-Way / 3-Way Live Conference Bridge (Admin/Staff):
   * Calls BOTH the complainer's phone AND the matched verified lawyer's phone (with automatic
   * same-category failover) and joins both into the exact same live Vonage conference room!
   */
  async bridgeLiveConferenceCall(
    actor: { userId?: string } | undefined,
    dto: {
      complainerPhone: string;
      lawyerPhone: string;
      backupLawyerPhones?: string[];
      caseReference?: string;
      language?: string;
    },
  ) {
    if (!dto.complainerPhone || !dto.lawyerPhone) {
      throw new BadRequestException('Both complainerPhone and lawyerPhone are required.');
    }
    const confRoom = `JL-CONF-${(dto.caseReference || Date.now().toString()).replace(/[^A-Za-z0-9_-]/g, '')}`;
    const lawyerChain = [dto.lawyerPhone, ...(dto.backupLawyerPhones || [])].map((p) =>
      normalizeAfricanPhone(p),
    );
    const complainerNormalized = normalizeAfricanPhone(dto.complainerPhone);

    // Dial complainer into conference room AND dial primary lawyer (with automatic failover) into the SAME room!
    const [complainerLeg, lawyerLeg] = await Promise.all([
      this.inviteLawyerIntoVonageConference(
        confRoom,
        [complainerNormalized],
        0,
        'Welcome to JusticeLine Africa live conference bridge. Please stay on the line; we are connecting you directly to your verified lawyer now without cutting off.',
        dto.caseReference || '',
      ),
      this.inviteLawyerIntoVonageConference(
        confRoom,
        lawyerChain,
        0,
        `JusticeLine Africa urgent live conference call. Case ${dto.caseReference || 'Direct Referral'}. Connecting you directly to the complainer now.`,
        dto.caseReference || '',
      ),
    ]);

    await this.prisma.auditLog.create({
      data: {
        actorId: actor?.userId || null,
        action: 'VOICE_LIVE_CONFERENCE_BRIDGED',
        resourceType: 'CALL_SESSION',
        resourceId: confRoom,
        metadata: {
          conferenceRoom: confRoom,
          complainerPhone: complainerNormalized,
          lawyerChain,
          complainerOk: complainerLeg.ok,
          lawyerOk: lawyerLeg.ok,
        },
      },
    });

    return {
      ok: complainerLeg.ok || lawyerLeg.ok,
      conferenceRoom: confRoom,
      complainerLeg,
      lawyerLeg,
      failoverChain: lawyerChain,
    };
  }

  /**
   * Admin-Only Live Outbound AI Phone Call via Vonage (RS256 JWT signed from encrypted Neon Postgres key).
   * Lets an authorised admin or verified lawyer test live voice AI research, evidence prep, or citizen triage
   * directly on their own phone without exposing outbound calling to the public.
   */
  async initiateAdminOutboundAiCall(
    actor: { userId?: string; roles?: string[] } | undefined,
    dto: {
      phoneNumber: string;
      mode?: 'LAWYER_RESEARCH' | 'EVIDENCE_PREP' | 'CITIZEN_ASSIST';
      language?: string;
    },
  ) {
    const rawNum = (dto.phoneNumber || '').trim();
    if (!rawNum) {
      throw new BadRequestException('Target phone number is required (e.g., +2348069056081).');
    }
    const normalized = normalizeAfricanPhone(rawNum);
    const digitsOnly = normalized.replace(/^\+/, '');

    const vg = await this.settings.getDecryptedProviderConfig('VONAGE_VOICE');
    if (!vg?.applicationId || !vg?.privateKey) {
      throw new BadRequestException(
        'Vonage Voice Application ID and Private Key (PEM) must be configured in Master Admin -> APIs & Keys -> Vonage Voice.',
      );
    }

    const now = Math.floor(Date.now() / 1000);
    const b64u = (s: string) => Buffer.from(s).toString('base64url');
    const header = b64u(JSON.stringify({ typ: 'JWT', alg: 'RS256' }));
    const payload = b64u(
      JSON.stringify({
        application_id: String(vg.applicationId).trim(),
        iat: now,
        exp: now + 900,
        jti: crypto.randomUUID(),
      }),
    );
    const pem = String(vg.privateKey).replace(/\\n/g, '\n').trim();
    const signature = crypto
      .sign('RSA-SHA256', Buffer.from(`${header}.${payload}`), pem)
      .toString('base64url');
    const jwt = `${header}.${payload}.${signature}`;

    const cfg = loadAppConfig();
    const mode = dto.mode || 'LAWYER_RESEARCH';
    const lang = dto.language || 'en';
    const webhookUrl = `${cfg.apiUrl.replace(/\/+$/, '')}/api/v1/voice/vonage/webhook?mode=${encodeURIComponent(mode)}&lang=${encodeURIComponent(lang)}`;
    const fromDigits = (vg.phoneNumber ? normalizeAfricanPhone(String(vg.phoneNumber)) : '12345678901').replace(/^\+/, '');

    const callRes = await fetch('https://api.nexmo.com/v1/calls', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${jwt}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: [{ type: 'phone', number: digitsOnly }],
        from: { type: 'phone', number: fromDigits },
        answer_url: [webhookUrl],
        answer_method: 'POST',
        event_url: [webhookUrl],
        event_method: 'POST',
      }),
    });

    const data = (await callRes.json().catch(() => ({}))) as Record<string, any>;
    if (!callRes.ok) {
      throw new BadRequestException(
        `Vonage call failed (HTTP ${callRes.status}): ${data?.title || data?.detail || JSON.stringify(data)}`,
      );
    }

    await this.prisma.auditLog.create({
      data: {
        actorId: actor?.userId || null,
        actorRoles: actor?.roles || [],
        action: 'ADMIN_OUTBOUND_AI_CALL_TRIGGERED',
        resourceType: 'CALL_SESSION',
        resourceId: data.uuid || 'vonage',
        metadata: { mode, lang, provider: 'VONAGE_VOICE', status: data.status },
      },
    });

    return {
      ok: true,
      provider: 'VONAGE_VOICE',
      status: data.status || 'started',
      callUuid: data.uuid,
      conversationUuid: data.conversation_uuid,
      to: normalized,
      mode,
      language: lang,
      message: `Live AI voice call initiated to ${normalized} (${mode}). Answer your phone to speak directly with JusticeLine AI.`,
    };
  }

  // ==========================================================================
  // 1. TWILIO PROGRAMMABLE VOICE — FULL MULTI-TURN CONVERSATION WEBHOOKS
  // ==========================================================================

  async handleTwilioWebhook(
    url: string,
    body: Record<string, string>,
    signatureHeader?: string,
  ): Promise<string> {
    const tw = await this.resolveTwilioConfig();
    if (!tw.configured || !tw.authToken) {
      throw new BadRequestException(
        'Twilio is not configured (configure in Master Admin → API Keys & Integrations). Use /api/v1/voice/simulate for local testing.',
      );
    }
    if (!signatureHeader || !verifyTwilioSignature(tw.authToken, url, body, signatureHeader)) {
      throw new ForbiddenException('Invalid X-Twilio-Signature header.');
    }

    await this.assertConcurrencyCapacity(tw.maxConcurrentCalls);

    const callSid = body.CallSid || `CA_${crypto.randomBytes(12).toString('hex')}`;
    const fromHash = sha256Hex(body.From || 'unknown');
    const country = await this.inferCountryByPhone(body.From || body.To);
    const internalSessionId = `JL-CALL-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;

    await this.prisma.callSession.create({
      data: {
        internalSessionId,
        twilioCallSid: callSid,
        callerPhoneHash: fromHash,
        countryId: country?.id ?? null,
        isSimulated: false,
        recordingEnabled: false,
        recordingConsent: false,
        status: 'ACTIVE',
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        events: {
          create: {
            eventType: 'TWILIO_CALL_STARTED',
            payload: { callSid, countryIso: country?.isoCode || 'NG' },
          },
        },
      },
    });

    const langAction = `${tw.webhookBaseUrl}/language?sid=${encodeURIComponent(internalSessionId)}`;
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<Response>',
      `<Gather input="dtmf" numDigits="1" timeout="7" action="${escapeXml(langAction)}" method="POST">`,
      '<Say>Welcome to JusticeLine Africa. This helpline provides legal information and safe referrals. It is not an emergency service and not a licensed lawyer. If you are in immediate physical danger, hang up and dial 1 1 2. This call is not recorded by default.</Say>',
      '<Say>Press 1 for English. Press 2 for Hausa. Press 3 for Yoruba. Press 4 for Igbo. Press 5 for French. Press 9 for Child Protection and Safety. Or press 0 for a human support officer.</Say>',
      '</Gather>',
      '<Say>We did not receive a selection. Continuing in English.</Say>',
      `<Redirect method="POST">${escapeXml(langAction)}&amp;Digits=1</Redirect>`,
      '</Response>',
    ].join('');
  }

  async handleTwilioLanguage(internalSessionId: string, digits: string): Promise<string> {
    const tw = await this.resolveTwilioConfig();
    const session = await this.prisma.callSession.findUnique({ where: { internalSessionId } });
    if (!session) throw new NotFoundException('Call session not found.');

    const cleanDigit = (digits || '1').trim();
    const turnAction = `${tw.webhookBaseUrl}/turn?sid=${encodeURIComponent(internalSessionId)}`;

    if (cleanDigit === '7') {
      const matched = await this.connectCallerToLocalLawyerAndHumanRights({
        sessionId: session.id,
        summary: 'Caller pressed Key 7 on Twilio Voice to connect to an available verified local lawyer.',
      });
      if (matched?.bridgePhone) {
        return [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<Response>',
          `<Say>Your case reference is ${escapeXml(matched.caseReference)}. Connecting you now to verified lawyer ${escapeXml(matched.matchedLawyer?.fullLegalName || 'on duty')} in ${escapeXml(matched.matchedLawyer?.area || 'your area')}. Please hold.</Say>`,
          `<Dial>${escapeXml(matched.bridgePhone)}</Dial>`,
          '</Response>',
        ].join('');
      }
      return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<Response>',
        `<Say>Your case reference is ${escapeXml(matched?.caseReference || '')}. Your request has been queued for the nearest verified lawyer and human rights partner. Thank you for calling JusticeLine Africa.</Say>`,
        '</Response>',
      ].join('');
    }

    if (cleanDigit === '0') {
      await this.prisma.callSession.update({
        where: { internalSessionId },
        data: {
          status: 'ESCALATED',
          events: { create: { eventType: 'CALLER_REQUESTED_HUMAN_OFFICER' } },
        },
      });
      if (tw.humanEscalationNumber) {
        return [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<Response>',
          '<Say>Connecting you now to a JusticeLine Africa human support officer. Please hold.</Say>',
          `<Dial>${escapeXml(tw.humanEscalationNumber)}</Dial>`,
          '</Response>',
        ].join('');
      }
      return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<Response>',
        `<Gather input="speech" speechTimeout="auto" action="${escapeXml(turnAction)}&amp;escalate=1" method="POST">`,
        '<Say>A human officer callback will be created for you. Please speak your location and brief concern after the tone so our human team can help you.</Say>',
        '</Gather>',
        '</Response>',
      ].join('');
    }

    if (cleanDigit === '9') {
      await this.prisma.callSession.update({
        where: { internalSessionId },
        data: {
          contextSnapshot: { mode: 'CHILD_PROTECTION' },
          events: { create: { eventType: 'CHILD_PROTECTION_PATHWAY_SELECTED' } },
        },
      });
      return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<Response>',
        `<Gather input="speech dtmf" numDigits="1" speechTimeout="auto" action="${escapeXml(turnAction)}&amp;child=1" method="POST">`,
        '<Say>You have reached the JusticeLine Child Protection and Safe Referral line. If a child is in immediate physical danger, hang up and dial 1 1 2 right now. Otherwise, speak calmly after the tone to describe the safety concern. A trained human Safeguarding Officer will review it.</Say>',
        '</Gather>',
        '</Response>',
      ].join('');
    }

    const lang = DIGIT_LANGUAGE_MAP[cleanDigit] || DIGIT_LANGUAGE_MAP['1'];
    await this.prisma.callSession.update({
      where: { internalSessionId },
      data: {
        preferredLanguage: lang.code,
        events: { create: { eventType: 'LANGUAGE_SELECTED', payload: { language: lang.code } } },
      },
    });

    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<Response>',
      `<Gather input="speech dtmf" language="${escapeXml(lang.twilioLang)}" speechTimeout="auto" action="${escapeXml(turnAction)}" method="POST">`,
      `<Say>You selected ${escapeXml(lang.name)}. Please speak your legal question or situation clearly now. You can also press 8 to open a case, 9 for Child Protection, or 0 for a human officer.</Say>`,
      '</Gather>',
      '<Say>I did not hear anything. Goodbye.</Say>',
      '</Response>',
    ].join('');
  }

  async handleTwilioTurn(
    internalSessionId: string,
    params: { SpeechResult?: string; Digits?: string; child?: string; escalate?: string },
  ): Promise<string> {
    const tw = await this.resolveTwilioConfig();
    const session = await this.prisma.callSession.findUnique({ where: { internalSessionId } });
    if (!session) throw new NotFoundException('Call session not found.');

    const turnAction = `${tw.webhookBaseUrl}/turn?sid=${encodeURIComponent(internalSessionId)}`;
    const speech = (params.SpeechResult || '').trim();
    const digit = (params.Digits || '').trim();

    if (digit === '0') {
      return this.handleTwilioLanguage(internalSessionId, '0');
    }
    if (digit === '9') {
      return this.handleTwilioLanguage(internalSessionId, '9');
    }

    const lower = speech.toLowerCase();
    const isChildMode =
      params.child === '1' ||
      (session.contextSnapshot as any)?.mode === 'CHILD_PROTECTION' ||
      CHILD_SAFETY_KEYWORDS.some((k) => lower.includes(k));

    if (isChildMode || digit === '8' || params.escalate === '1') {
      const created = await this.createPhoneOnlyCaseOrSafeguarding({
        session,
        summary: speech || 'Caller pressed keypad option for protected case / safeguarding.',
        isChildProtection: isChildMode,
        isImmediateDanger: isChildMode || params.escalate === '1',
      });
      const spokenRef = created?.reference?.split('').join(' ') || 'pending';
      const pinMsg = created?.recoveryPin
        ? ` Your 4 digit recovery pin is ${created.recoveryPin.split('').join(' ')}.`
        : '';
      return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<Response>',
        `<Say>Thank you. We have created a protected record for you with no internet required. Your reference number is ${escapeXml(spokenRef)}.${escapeXml(pinMsg)} A human officer has been notified to review your case.</Say>`,
        `<Gather input="speech dtmf" speechTimeout="auto" action="${escapeXml(turnAction)}" method="POST">`,
        '<Say>You may add more details now, or hang up when finished.</Say>',
        '</Gather>',
        '</Response>',
      ].join('');
    }

    const aiResp = await this.ai.legalAssist(null, {
      prompt: speech || 'General citizen rights inquiry',
      countryId: session.countryId ?? undefined,
      preferredLanguage: session.preferredLanguage,
      mode: 'CITIZEN_ASSIST',
    });

    await this.prisma.callEvent.create({
      data: {
        callSessionId: session.id,
        eventType: 'VOICE_AI_TURN',
        payload: { providerStatus: aiResp.providerStatus, urgency: aiResp.urgencyAssessment },
      },
    });

    const spokenReply = aiResp.explanation.slice(0, 650);
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<Response>',
      `<Say>${escapeXml(spokenReply)}</Say>`,
      `<Gather input="speech dtmf" speechTimeout="auto" action="${escapeXml(turnAction)}" method="POST">`,
      '<Say>You can ask another question now, press 8 to open a protected case and receive your case reference number, press 9 for Child Protection, or press 0 for a human officer.</Say>',
      '</Gather>',
      '<Say>Thank you for calling JusticeLine Africa. Stay safe.</Say>',
      '</Response>',
    ].join('');
  }

  // ==========================================================================
  // 2. AFRICA'S TALKING PAN-AFRICAN VOICE WEBHOOK (+234 / +233 / +254)
  // ==========================================================================

  async handleAfricasTalkingWebhook(body: Record<string, string>): Promise<string> {
    const at = await this.resolveAfricasTalkingConfig();
    const sessionId = body.sessionId || `AT_${crypto.randomBytes(8).toString('hex')}`;
    const isActive = body.isActive !== '0';
    const dtmf = (body.dtmfDigits || '').trim();
    const caller = body.callerNumber || 'unknown';
    const country = await this.inferCountryByPhone(caller);

    if (!isActive) {
      await this.prisma.callSession.updateMany({
        where: { twilioCallSid: sessionId },
        data: { status: 'COMPLETED', endedAt: new Date() },
      });
      return '<?xml version="1.0" encoding="UTF-8"?><Response/>';
    }

    let session = await this.prisma.callSession.findUnique({ where: { twilioCallSid: sessionId } });
    if (!session) {
      session = await this.prisma.callSession.create({
        data: {
          internalSessionId: `AT-CALL-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
          twilioCallSid: sessionId,
          callerPhoneHash: sha256Hex(caller),
          countryId: country?.id ?? null,
          isSimulated: false,
          recordingEnabled: false,
          recordingConsent: false,
          status: 'ACTIVE',
          expiresAt: new Date(Date.now() + 30 * 60 * 1000),
          events: { create: { eventType: 'AFRICAS_TALKING_CALL_STARTED' } },
        },
      });
    }

    if (!dtmf) {
      return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<Response>',
        '<GetDigits timeout="8" numDigits="1">',
        '<Say>Welcome to JusticeLine Africa regional telephone helpline. Not an emergency service; dial 1 1 2 in immediate danger. Press 1 for English rights and legal help. Press 2 for Hausa. Press 8 to open a protected phone case. Press 9 for Child Protection and Safety. Press 0 for a human officer.</Say>',
        '</GetDigits>',
        '<Say>No key pressed. Goodbye.</Say>',
        '</Response>',
      ].join('');
    }

    if (dtmf === '9' || dtmf === '8') {
      const created = await this.createPhoneOnlyCaseOrSafeguarding({
        session,
        summary: `Regional telephone helpline request via Africa's Talking (key ${dtmf}).`,
        isChildProtection: dtmf === '9',
        isImmediateDanger: dtmf === '9',
      });
      const spokenRef = created?.reference?.split('').join(' ') || 'pending';
      return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<Response>',
        `<Say>Your protected JusticeLine reference is ${escapeXml(spokenRef)}. A human officer has been notified. Thank you for calling.</Say>`,
        '</Response>',
      ].join('');
    }

    if (dtmf === '7') {
      const matched = await this.connectCallerToLocalLawyerAndHumanRights({
        sessionId: session.id,
        summary: "Caller pressed Key 7 on Africa's Talking Voice for Free Government Legal Aid lawyer.",
        lawyerTierPreference: 'FREE_GOVERNMENT',
      });
      const dialList =
        matched?.sameCategoryFailoverPhones && matched.sameCategoryFailoverPhones.length > 0
          ? matched.sameCategoryFailoverPhones.join(',')
          : matched?.bridgePhone || '';
      if (dialList) {
        return [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<Response>',
          `<Say>Your JusticeLine case reference is ${escapeXml(matched?.caseReference || '')}. Connecting you live to an available verified Free Government Legal Aid lawyer in ${escapeXml(matched?.matchedLawyer?.area || 'your area')}. If the first lawyer is busy, the system will automatically try the next available lawyer in the same team. Please hold.</Say>`,
          `<Dial phoneNumbers="${escapeXml(dialList)}" sequential="true"/>`,
          '</Response>',
        ].join('');
      }
      return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<Response>',
        `<Say>Your JusticeLine case reference is ${escapeXml(matched?.caseReference || '')}. A verified lawyer in your area has been notified and will follow up shortly.</Say>`,
        '</Response>',
      ].join('');
    }

    if (dtmf === '0' && at.humanEscalationNumber) {
      return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<Response>',
        '<Say>Transferring you to a JusticeLine Africa human officer now.</Say>',
        `<Dial phoneNumbers="${escapeXml(at.humanEscalationNumber)}"/>`,
        '</Response>',
      ].join('');
    }

    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<Response>',
      '<Say>Thank you for calling JusticeLine Africa. Press 8 to open a phone case, 9 for Child Protection, or 0 for a human officer.</Say>',
      '</Response>',
    ].join('');
  }

  // ==========================================================================
  // 3. LOCAL CALL SIMULATOR (TEST MODE — MIRRORS REAL KEYPAD & VOICE FLOW)
  // ==========================================================================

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
        'LOCAL CALL SIMULATOR (TEST MODE): Mirrors the real Twilio & Africa’s Talking telephone keypad + voice flow locally without placing a paid PSTN call.',
      spokenGreeting:
        'Welcome to JusticeLine Africa. Press 1 English, 2 Hausa, 3 Yoruba, 4 Igbo, 5 French, 8 Open Phone-Only Case, 9 Child Protection, or 0 Human Officer — or simply speak your question.',
      session,
    };
  }

  async handleSimulatedTurn(
    internalSessionId: string,
    utterance: string,
    digit?: string,
  ) {
    const session = await this.prisma.callSession.findUnique({ where: { internalSessionId } });
    if (!session) throw new NotFoundException('Call session not found.');
    if (session.status !== 'ACTIVE' || session.expiresAt < new Date()) {
      throw new BadRequestException('Call session is closed or expired.');
    }

    if (digit && DIGIT_LANGUAGE_MAP[digit]) {
      const lang = DIGIT_LANGUAGE_MAP[digit];
      await this.prisma.callSession.update({
        where: { internalSessionId },
        data: { preferredLanguage: lang.code },
      });
      return {
        isSimulated: true,
        internalSessionId,
        spokenPrompt: `Language set to ${lang.name}. Please speak your question now.`,
        aiResponse: {
          providerStatus: 'IVR_MENU',
          explanation: `Language switched to ${lang.name} (${lang.code}). Speak your question or press 8 to open a phone-only case, 9 for Child Protection, or 0 for Human Support.`,
        },
      };
    }

    if (digit === '7') {
      const matched = await this.connectCallerToLocalLawyerAndHumanRights({
        sessionId: session.id,
        areaHint: utterance || undefined,
        summary: utterance || 'Simulated caller pressed Key 7 to connect to local verified lawyer & human rights.',
      });
      return {
        isSimulated: true,
        internalSessionId,
        callerIdCode: matched?.callerIdCode,
        caseReference: matched?.caseReference,
        referralId: matched?.referralId,
        matchedLawyer: matched?.matchedLawyer,
        matchedHumanRightsOrgs: matched?.matchedHumanRightsOrgs,
        aiResponse: {
          providerStatus: 'LOCAL_LAWYER_HUMAN_RIGHTS_CONNECTED',
          explanation: `Connected to local verified lawyer ${matched?.matchedLawyer?.fullLegalName || 'pending'} (${matched?.matchedLawyer?.area || 'Nigeria'}) and ${matched?.matchedHumanRightsOrgs?.length || 0} local legal-aid/human-rights organisation(s). Case: ${matched?.caseReference} | Caller ID: ${matched?.callerIdCode}.`,
        },
      };
    }

    if (digit === '8' || digit === '9' || digit === '0') {
      const created = await this.createPhoneOnlyCaseOrSafeguarding({
        session,
        summary: utterance || `Simulated telephone keypad option ${digit}.`,
        isChildProtection: digit === '9',
        isImmediateDanger: digit === '9' || digit === '0',
      });
      return {
        isSimulated: true,
        internalSessionId,
        createdRecord: created,
        aiResponse: {
          providerStatus: 'PHONE_ONLY_CASE_CREATED',
          explanation: created
            ? `Protected phone-only ${created.kind} created! Reference: ${created.reference}${created.recoveryPin ? ` | 4-Digit Recovery PIN: ${created.recoveryPin}` : ''}. Human officer notified.`
            : 'Escalated to human support.',
        },
      };
    }

    const prevCtx = (session.contextSnapshot as Record<string, any>) || {};
    const history = Array.isArray(prevCtx.turns)
      ? prevCtx.turns.map((t: any) => ({
          role: (t.speaker === 'ASSISTANT' ? 'assistant' : 'user') as 'user' | 'assistant',
          content: String(t.text || ''),
        }))
      : [];

    const aiResponse = await this.ai.legalAssist(null, {
      prompt: utterance,
      countryId: session.countryId ?? undefined,
      preferredLanguage: session.preferredLanguage,
      mode: 'CITIZEN_ASSIST',
      conversationHistory: history,
    });

    const saved = await this.recordCallTurnAndUpdateFile({
      sessionId: session.id,
      providerKey: 'LOCAL_SIMULATOR',
      callerText: utterance,
      assistantText: aiResponse.explanation,
      aiProviderUsed: aiResponse.providerUsed,
      urgency: aiResponse.urgencyAssessment,
    });

    return {
      isSimulated: session.isSimulated,
      internalSessionId: session.internalSessionId,
      providerCallId: session.twilioCallSid,
      callerIdCode: saved?.callerIdCode,
      caseReference: saved?.caseReference,
      callerMessageId: saved?.callerMessageId,
      assistantMessageId: saved?.assistantMessageId,
      callRecordDocumentId: saved?.callRecordDocumentId,
      callRecordFileName: saved?.callRecordFileName,
      aiResponse,
    };
  }

  async endCallSession(internalSessionId: string) {
    const session = await this.prisma.callSession.findUnique({ where: { internalSessionId } });
    if (!session) throw new NotFoundException('Call session not found.');
    const updated = await this.prisma.callSession.update({
      where: { internalSessionId },
      data: {
        status: 'COMPLETED',
        endedAt: new Date(),
        events: { create: { eventType: 'CALL_DISCONNECTED' } },
      },
    });
    const postCallSms = await this.sendPostCallCaseSummarySms(session.id);
    return { ...updated, postCallSms };
  }

  /**
   * Sends a concise, professional post-call SMS to the complainer's phone number with their
   * official JusticeLine Africa Case Reference ID, current Status, and assigned lawyer (if any).
   * Tries Vonage SMS -> Twilio SMS -> Africa's Talking SMS with deduplication & audit logging.
   */
  async sendPostCallCaseSummarySms(
    sessionId: string,
    overridePhone?: string,
  ): Promise<{ sent: boolean; provider?: string; to?: string; referenceNumber?: string; status?: string; reason?: string }> {
    const session = await this.prisma.callSession.findUnique({ where: { id: sessionId } });
    if (!session) return { sent: false, reason: 'SESSION_NOT_FOUND' };

    const ctx = (session.contextSnapshot && typeof session.contextSnapshot === 'object'
      ? session.contextSnapshot
      : {}) as Record<string, any>;

    if (ctx.postCallSmsSent) {
      return {
        sent: true,
        provider: ctx.postCallSms?.provider || 'ALREADY_SENT',
        to: ctx.postCallSms?.to,
        referenceNumber: ctx.referenceNumber || ctx.caseReference || session.internalSessionId,
        status: ctx.resolutionStatus || 'IN_PROGRESS',
        reason: 'ALREADY_SENT',
      };
    }

    const rawPhone = overridePhone || ctx.callerPhoneNumber || ctx.callerProfile?.phoneNumber || '';
    if (!rawPhone || rawPhone === 'unknown' || rawPhone.length < 7) {
      return { sent: false, reason: 'NO_VALID_CALLER_PHONE' };
    }
    const toPhone = normalizeAfricanPhone(rawPhone);
    const refNo = ctx.referenceNumber || ctx.caseReference || session.internalSessionId;
    const statusLabel = ctx.resolutionStatus || 'IN_PROGRESS';
    const lawyerName = ctx.assignedLawyer?.fullLegalName || null;
    const isHausa = session.preferredLanguage === 'ha';

    const smsBody = isHausa
      ? `JusticeLine Africa: An adana korafinka. Lambar Shaida (Case ID): ${refNo}. Matsayi: ${statusLabel}.${lawyerName ? ` Lauya: ${lawyerName}.` : ''} Kira +2342013502001 don karin bayani.`
      : `JusticeLine Africa: Your report is recorded. Case ID: ${refNo}. Status: ${statusLabel}.${lawyerName ? ` Assigned Lawyer: ${lawyerName}.` : ''} Helpline: +2342013502001.`;

    let sent = false;
    let usedProvider = 'NONE';
    let lastError = '';

    // 1. Primary SMS: Vonage SMS API (uses encrypted VONAGE_VOICE apiKey & apiSecret)
    try {
      const vg = await this.settings.getDecryptedProviderConfig('VONAGE_VOICE');
      if (vg?.apiKey && vg?.apiSecret) {
        const res = await fetch('https://rest.nexmo.com/sms/json', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            api_key: String(vg.apiKey).trim(),
            api_secret: String(vg.apiSecret).trim(),
            from: 'JusticeLine',
            to: toPhone.replace(/^\+/, ''),
            text: smsBody,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          messages?: Array<{ status?: string; 'error-text'?: string }>;
        };
        if (res.ok && data?.messages?.[0]?.status === '0') {
          sent = true;
          usedProvider = 'VONAGE_SMS';
        } else {
          lastError = data?.messages?.[0]?.['error-text'] || `VONAGE_HTTP_${res.status}`;
        }
      }
    } catch (e: any) {
      lastError = e?.message || 'VONAGE_SMS_ERROR';
    }

    // 2. Failover SMS: Twilio SMS API
    if (!sent) {
      try {
        const tw = await this.settings.getDecryptedProviderConfig('TWILIO_VOICE');
        if (tw?.accountSid && tw?.authToken && tw?.phoneNumber) {
          const auth = Buffer.from(`${tw.accountSid}:${tw.authToken}`).toString('base64');
          const params = new URLSearchParams({
            To: toPhone,
            From: String(tw.phoneNumber),
            Body: smsBody,
          });
          const res = await fetch(
            `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(String(tw.accountSid))}/Messages.json`,
            {
              method: 'POST',
              headers: {
                Authorization: `Basic ${auth}`,
                'Content-Type': 'application/x-www-form-urlencoded',
              },
              body: params.toString(),
            },
          );
          if (res.ok) {
            sent = true;
            usedProvider = 'TWILIO_SMS';
          } else {
            lastError = `TWILIO_HTTP_${res.status}`;
          }
        }
      } catch (e: any) {
        lastError = e?.message || 'TWILIO_SMS_ERROR';
      }
    }

    const smsMeta = {
      sent,
      provider: usedProvider,
      to: toPhone,
      referenceNumber: refNo,
      status: statusLabel,
      message: smsBody,
      sentAt: new Date().toISOString(),
      reason: sent ? 'DELIVERED' : lastError || 'NO_SMS_PROVIDER_CONFIGURED',
    };

    await this.prisma.callSession.update({
      where: { id: session.id },
      data: {
        contextSnapshot: {
          ...ctx,
          postCallSmsSent: sent,
          postCallSms: smsMeta,
        },
        events: {
          create: {
            eventType: sent ? 'POST_CALL_SMS_SENT' : 'POST_CALL_SMS_ATTEMPTED',
            payload: smsMeta,
          },
        },
      },
    });

    return {
      sent,
      provider: usedProvider,
      to: toPhone,
      referenceNumber: refNo,
      status: statusLabel,
      reason: smsMeta.reason,
    };
  }

  async listRecentSessions() {
    const sessions = await this.prisma.callSession.findMany({
      include: { events: { orderBy: { createdAt: 'desc' }, take: 5 } },
      orderBy: { startedAt: 'desc' },
      take: 40,
    });
    return sessions.map((s) => {
      const ctx = (s.contextSnapshot && typeof s.contextSnapshot === 'object'
        ? s.contextSnapshot
        : {}) as Record<string, any>;
      return {
        ...s,
        summaryRecord: {
          referenceNumber: ctx.referenceNumber || ctx.caseReference || s.internalSessionId,
          internalSessionId: s.internalSessionId,
          activeProvider: ctx.activeProvider || (s.isSimulated ? 'LOCAL_SIMULATOR' : 'VOICE'),
          callerIdCode: ctx.callerIdCode || null,
          callerPhoneNumber: ctx.callerPhoneNumber || ctx.callerProfile?.phoneNumber || s.callerPhoneHash || null,
          callerProfile: ctx.callerProfile || null,
          preferredLanguage: s.preferredLanguage,
          emotionalState: ctx.emotionalState || 'CALM',
          callSummary: ctx.callSummary || (Array.isArray(ctx.turns) && ctx.turns.length > 0 ? String(ctx.turns[0]?.text || '').slice(0, 180) : 'Call logged'),
          actionTaken: ctx.actionTaken || (s.status === 'COMPLETED' ? 'CALL_COMPLETED' : 'IN_PROGRESS'),
          resolutionStatus: ctx.resolutionStatus || (s.status === 'COMPLETED' ? 'RESOLVED' : 'OPEN'),
          assignedLawyer: ctx.assignedLawyer || null,
          postCallSms: ctx.postCallSms || null,
          resolutionNotes: ctx.resolutionNotes || null,
          resolvedAt: ctx.resolvedAt || null,
          startedAt: s.startedAt,
          totalTurns: Array.isArray(ctx.turns) ? ctx.turns.length : 0,
        },
      };
    });
  }

  /**
   * Detects spoken language choice ("Hausa", "two", "biyu", "Yoruba", "Igbo", "Fulfulde", "Pidgin", "English")
   * so language selection works seamlessly in conversation even when phone keypad DTMF is not used.
   */
  private extractSpokenLanguageDigit(speech: string, isExpectingChoice: boolean): string | null {
    const s = String(speech || '').trim().toLowerCase();
    if (!s) return null;
    if (/^(1|one|english|speak english|in english|switch to english|daya)$/.test(s)) return '1';
    if (/^(2|two|hausa|speak hausa|in hausa|switch to hausa|magana da hausa|da hausa|biyu)$/.test(s)) return '2';
    if (/^(3|three|yoruba|yorùbá|speak yoruba|in yoruba|switch to yoruba|uku)$/.test(s)) return '3';
    if (/^(4|four|igbo|speak igbo|in igbo|switch to igbo|hudu)$/.test(s)) return '4';
    if (/^(5|five|fulfulde|fulani|speak fulfulde|speak fulani|in fulfulde|biyar)$/.test(s)) return '5';
    if (/^(6|six|pidgin|nigerian pidgin|speak pidgin|in pidgin|shida)$/.test(s)) return '6';
    if (isExpectingChoice && s.length <= 40) {
      if (/\bhausa\b/.test(s)) return '2';
      if (/\byor[uù]b[aá]\b/.test(s)) return '3';
      if (/\bigbo\b/.test(s)) return '4';
      if (/\b(fulfulde|fulani)\b/.test(s)) return '5';
      if (/\bpidgin\b/.test(s)) return '6';
      if (/\benglish\b/.test(s)) return '1';
    }
    return null;
  }

  /**
   * Sends an instant SMS alert to a verified lawyer the moment a case is assigned to them.
   */
  private async sendLawyerAssignmentSms(params: {
    lawyerPhone: string;
    lawyerName: string;
    caseReference: string;
    clientPhone: string;
    clientName: string;
    summary: string;
  }) {
    try {
      const vg = await this.settings.getDecryptedProviderConfig('VONAGE_VOICE');
      if (!vg?.apiKey || !vg?.apiSecret) return;
      const toDigits = normalizeAfricanPhone(params.lawyerPhone).replace(/^\+/, '');
      const text = `JusticeLine Urgent Referral (${params.caseReference}): Client ${params.clientName} (${params.clientPhone}). Issue: ${params.summary}. Please answer the conference call or call back.`;
      await fetch('https://rest.nexmo.com/sms/json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: String(vg.apiKey).trim(),
          api_secret: String(vg.apiSecret).trim(),
          from: 'JusticeLine',
          to: toDigits,
          text,
        }),
      });
    } catch {
      // Non-fatal
    }
  }

  /**
   * Feature #1: Public Citizen Case Status Tracker (No-Login Lookup by Case Reference + Last 4 Digits of Phone).
   * Privacy-safe: returns status, assigned lawyer name, action taken, and safe next steps — ZERO private transcripts.
   */
  async lookupPublicCaseStatus(reference: string, phoneLast4: string) {
    const cleanRef = String(reference || '').trim().toUpperCase();
    const cleanLast4 = String(phoneLast4 || '').replace(/\D/g, '').slice(-4);
    if (!cleanRef || cleanLast4.length !== 4) {
      throw new BadRequestException('Please enter both your Case Reference ID and the last 4 digits of your phone number.');
    }

    const sessions = await this.prisma.callSession.findMany({
      orderBy: { startedAt: 'desc' },
      take: 200,
    });
    const match = sessions.find((s) => {
      const ctx = (s.contextSnapshot && typeof s.contextSnapshot === 'object' ? s.contextSnapshot : {}) as Record<string, any>;
      const refCandidates = [s.internalSessionId, ctx.referenceNumber, ctx.caseReference]
        .filter(Boolean)
        .map((v) => String(v).toUpperCase());
      if (!refCandidates.includes(cleanRef)) return false;
      const phone = String(ctx.callerPhoneNumber || ctx.callerProfile?.phoneNumber || '').replace(/\D/g, '');
      return phone.endsWith(cleanLast4);
    });

    if (!match) {
      throw new NotFoundException('No matching case found for that Reference ID and phone last 4 digits.');
    }

    const ctx = (match.contextSnapshot as Record<string, any>) || {};
    return {
      found: true,
      referenceNumber: ctx.referenceNumber || ctx.caseReference || match.internalSessionId,
      status: ctx.resolutionStatus || (match.status === 'COMPLETED' ? 'RESOLVED' : 'IN_PROGRESS'),
      actionTaken: ctx.actionTaken || 'LOGGED_AND_REVIEWING',
      preferredLanguage: match.preferredLanguage,
      assignedLawyer: ctx.assignedLawyer
        ? {
            fullLegalName: ctx.assignedLawyer.fullLegalName,
            tier: ctx.assignedLawyer.tier,
            area: ctx.assignedLawyer.area,
          }
        : null,
      resolutionNotes: ctx.resolutionNotes || null,
      lastUpdatedAt: match.endedAt || match.startedAt,
      helplineNumber: '+234 201 350 2001',
    };
  }

  /**
   * Feature #2: Lawyer Live "Available / Busy Now" Toggle (updates Neon Postgres immediately).
   */
  async toggleMyLawyerAvailability(
    actor: { userId?: string; roles?: string[] } | undefined,
    dto: { isAcceptingCases: boolean; lawyerId?: string },
  ) {
    const isAdmin = (actor?.roles || []).includes('GLOBAL_SUPER_ADMIN');
    const lawyer = dto.lawyerId && isAdmin
      ? await this.prisma.lawyer.findUnique({ where: { id: dto.lawyerId } })
      : await this.prisma.lawyer.findFirst({ where: { userId: actor?.userId } });
    if (!lawyer) throw new NotFoundException('Verified lawyer profile not found for this account.');

    await this.prisma.lawyerAvailability.updateMany({
      where: { lawyerId: lawyer.id },
      data: { isAcceptingCases: Boolean(dto.isAcceptingCases) },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor?.userId || null,
        action: 'LAWYER_AVAILABILITY_TOGGLED',
        resourceType: 'LAWYER',
        resourceId: lawyer.id,
        metadata: { fullLegalName: lawyer.fullLegalName, isAcceptingCases: Boolean(dto.isAcceptingCases) },
      },
    });

    return {
      ok: true,
      lawyerId: lawyer.id,
      fullLegalName: lawyer.fullLegalName,
      isAcceptingCases: Boolean(dto.isAcceptingCases),
    };
  }

  /**
   * Feature #3: Child-Protection 15-Minute SLA Watchdog.
   * Returns any urgent/trauma or child-protection call open > 15 minutes without resolution.
   */
  async getChildProtectionSlaAlerts() {
    const cutoff = new Date(Date.now() - 15 * 60 * 1000);
    const sessions = await this.prisma.callSession.findMany({
      where: { startedAt: { lt: cutoff } },
      orderBy: { startedAt: 'desc' },
      take: 100,
    });
    const alerts = sessions
      .map((s) => {
        const ctx = (s.contextSnapshot && typeof s.contextSnapshot === 'object' ? s.contextSnapshot : {}) as Record<string, any>;
        const status = String(ctx.resolutionStatus || 'OPEN');
        const emo = String(ctx.emotionalState || 'CALM');
        const summary = String(ctx.callSummary || '');
        const isUrgent =
          ['URGENT_TRAUMA', 'CRYING_OR_PANIC'].includes(emo) ||
          /\b(child|yaro|yara|rape|fyade|fyaɗe|abuse|abused|omo|nwa|ɓiɗɗo)\b/i.test(summary);
        if (!isUrgent || ['RESOLVED', 'CLOSED'].includes(status)) return null;
        const minutesOpen = Math.floor((Date.now() - new Date(s.startedAt).getTime()) / 60000);
        return {
          internalSessionId: s.internalSessionId,
          referenceNumber: ctx.referenceNumber || ctx.caseReference || s.internalSessionId,
          emotionalState: emo,
          status,
          minutesOpen,
          preferredLanguage: s.preferredLanguage,
          assignedLawyer: ctx.assignedLawyer?.fullLegalName || 'Unassigned',
          startedAt: s.startedAt,
        };
      })
      .filter(Boolean);

    return {
      slaThresholdMinutes: 15,
      overdueCount: alerts.length,
      alerts,
    };
  }

  /**
   * Feature #4: One-Click Anonymised UNICEF & Government Impact Report Export (Zero PII CSV).
   */
  async exportAnonymisedImpactCsv(): Promise<string> {
    const sessions = await this.prisma.callSession.findMany({
      orderBy: { startedAt: 'desc' },
      take: 500,
    });
    const header = [
      'Reference_ID',
      'Date_UTC',
      'Provider',
      'Language',
      'State',
      'Emotional_State',
      'Action_Taken',
      'Lawyer_Assigned',
      'Post_Call_SMS_Sent',
      'Resolution_Status',
    ].join(',');
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = sessions.map((s) => {
      const ctx = (s.contextSnapshot && typeof s.contextSnapshot === 'object' ? s.contextSnapshot : {}) as Record<string, any>;
      return [
        esc(ctx.referenceNumber || ctx.caseReference || s.internalSessionId),
        esc(new Date(s.startedAt).toISOString()),
        esc(ctx.activeProvider || 'VOICE'),
        esc(s.preferredLanguage),
        esc(ctx.callerProfile?.state || 'Nigeria'),
        esc(ctx.emotionalState || 'CALM'),
        esc(ctx.actionTaken || 'LOGGED'),
        esc(ctx.assignedLawyer?.tier || 'NONE'),
        esc(ctx.postCallSms?.sent ? 'YES' : 'NO'),
        esc(ctx.resolutionStatus || 'OPEN'),
      ].join(',');
    });
    return [header, ...rows].join('\n');
  }

  /**
   * Updates the official Call Summary, Action Taken, and Resolution Status for reference & audit use.
   * Mirrors RESOLVED status onto any linked ClientCase so nothing falls through the cracks.
   */
  async updateCallResolution(
    internalSessionId: string,
    actor: { userId?: string } | undefined,
    dto: {
      resolutionStatus: 'OPEN' | 'IN_PROGRESS' | 'ESCALATED_TO_LAWYER' | 'RESOLVED' | 'CLOSED';
      actionTaken?: string;
      resolutionNotes?: string;
      callSummary?: string;
    },
  ) {
    const session = await this.prisma.callSession.findUnique({ where: { internalSessionId } });
    if (!session) throw new NotFoundException('Call session not found.');
    const prevCtx = (session.contextSnapshot && typeof session.contextSnapshot === 'object'
      ? session.contextSnapshot
      : {}) as Record<string, any>;

    const nextStatus = dto.resolutionStatus || 'RESOLVED';
    const resolvedAt = nextStatus === 'RESOLVED' || nextStatus === 'CLOSED' ? new Date().toISOString() : prevCtx.resolvedAt || null;

    const updated = await this.prisma.callSession.update({
      where: { id: session.id },
      data: {
        status: nextStatus === 'RESOLVED' || nextStatus === 'CLOSED' ? 'COMPLETED' : session.status,
        endedAt: nextStatus === 'RESOLVED' || nextStatus === 'CLOSED' ? session.endedAt || new Date() : session.endedAt,
        contextSnapshot: {
          ...prevCtx,
          resolutionStatus: nextStatus,
          actionTaken: dto.actionTaken || prevCtx.actionTaken || 'RESOLVED_BY_OFFICER',
          resolutionNotes: dto.resolutionNotes ?? prevCtx.resolutionNotes ?? null,
          callSummary: dto.callSummary || prevCtx.callSummary || null,
          resolvedAt,
          resolvedByUserId: actor?.userId || null,
        },
        events: {
          create: {
            eventType: 'CALL_RESOLUTION_UPDATED',
            payload: {
              resolutionStatus: nextStatus,
              actionTaken: dto.actionTaken || prevCtx.actionTaken || 'RESOLVED_BY_OFFICER',
              resolutionNotes: dto.resolutionNotes || null,
              resolvedAt,
            },
          },
        },
      },
    });

    if (session.caseId && (nextStatus === 'RESOLVED' || nextStatus === 'CLOSED')) {
      await this.prisma.clientCase
        .update({
          where: { id: session.caseId },
          data: { status: nextStatus === 'CLOSED' ? 'CLOSED' : 'RESOLVED' },
        })
        .catch(() => null);
    }

    await this.prisma.auditLog.create({
      data: {
        actorId: actor?.userId || null,
        action: 'CALL_RESOLUTION_RECORDED',
        resourceType: 'CALL_SESSION',
        resourceId: internalSessionId,
        metadata: {
          referenceNumber: prevCtx.referenceNumber || prevCtx.caseReference || internalSessionId,
          resolutionStatus: nextStatus,
          actionTaken: dto.actionTaken || prevCtx.actionTaken || 'RESOLVED_BY_OFFICER',
          resolutionNotes: dto.resolutionNotes || null,
        },
      },
    });

    return {
      ok: true,
      internalSessionId,
      referenceNumber: prevCtx.referenceNumber || prevCtx.caseReference || internalSessionId,
      resolutionStatus: nextStatus,
      actionTaken: dto.actionTaken || prevCtx.actionTaken || 'RESOLVED_BY_OFFICER',
      resolutionNotes: dto.resolutionNotes || null,
      resolvedAt,
      sessionStatus: updated.status,
    };
  }

  // ---------------------------------------------------------------------------
  // HUMAN-LIKE NATIVE NIGERIAN VOICE TTS ENGINE (Gemini 2.5 Flash Preview TTS)
  // Generates warm, natural human speech in Hausa, Yoruba, Igbo, Fulfulde,
  // Nigerian Pidgin & Nigerian English as 8kHz telecom WAV or 24kHz HD WAV.
  // ---------------------------------------------------------------------------
  private readonly ttsAudioCache = new Map<string, Buffer>();

  private getTtsSigningSecret(): string {
    const cfg = loadAppConfig();
    return crypto
      .createHash('sha256')
      .update(`${cfg.jwtSecret || 'justiceline-tts-secret'}::human-voice-v1`)
      .digest('hex');
  }

  buildSignedTtsUrl(text: string, lang = 'en', rate: 8000 | 24000 = 8000): string {
    const cfg = loadAppConfig();
    const cleanText = String(text || '')
      .replace(/[*#_`]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 600);
    const cleanLang = String(lang || 'en').trim().toLowerCase();
    const sig = crypto
      .createHmac('sha256', this.getTtsSigningSecret())
      .update(`${cleanLang}|${rate}|${cleanText}`)
      .digest('hex')
      .slice(0, 24);
    const base = cfg.apiUrl.replace(/\/+$/, '');
    return `${base}/api/v1/voice/tts/speak.wav?lang=${encodeURIComponent(cleanLang)}&rate=${rate}&text=${encodeURIComponent(cleanText)}&sig=${sig}`;
  }

  verifySignedTtsSignature(text: string, lang: string, rate: number, sig: string): boolean {
    if (!sig || !text) return false;
    const expected = crypto
      .createHmac('sha256', this.getTtsSigningSecret())
      .update(`${String(lang || 'en').trim().toLowerCase()}|${rate}|${text}`)
      .digest('hex')
      .slice(0, 24);
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig.slice(0, 24).padEnd(24, '0')));
  }

  getStaticGreetingText(lang = 'en'): string {
    const l = String(lang || 'en').trim().toLowerCase();
    if (l === 'ha' || l === 'hausa') {
      return 'Barka da zuwa JusticeLine Africa. Kare hakkin yara shi ne babban fifikonmu, da taimakon shari’a ga kowa. Idan yaro ko wani yana cikin hatsari yanzu, kira 1 1 2. Kafin mu ci gaba, don Allah faɗi sunanka, jiharka, da ƙorafinka.';
    }
    if (l === 'yo' || l === 'yoruba') {
      return 'Ẹ káàbọ̀ sí JusticeLine Africa. Ààbò ọmọdé ni ìṣáájú wa, pẹ̀lú ìrànlọ́wọ́ òfin fún gbogbo ènìyàn. Tí ọmọdé tàbí ẹnikẹ́ni bá wà nínú ewu lẹ́sẹ̀kẹsẹ̀, pe 1 1 2. Kí a tó tẹ̀síwájú, jọ̀wọ́ sọ orúkọ rẹ, ìpínlẹ̀ rẹ, àti ẹ̀sùn rẹ.';
    }
    if (l === 'ig' || l === 'igbo') {
      return 'Nnọọ na JusticeLine Africa. Nchedo ụmụaka bụ ihe mbụ anyị na-ebute ụzọ, yana enyemaka iwu maka mmadụ niile. Ọ bụrụ na nwa ma ọ bụ onye ọ bụla nọ n’ihe ize ndụ ugbu a, kpọọ 1 1 2. Tupu anyị gaa n’ihu, biko kwuo aha gị, steeti gị, na mkpesa gị.';
    }
    if (l === 'ff' || l === 'fulani' || l === 'fulfulde') {
      return 'A jaɓɓaama e JusticeLine Africa. Reenugol sukaaɓe woni arandeejum amin, e ballal sariya ngam yimɓe fuu. So ɓiɗɗo walla goɗɗo woni e kulol jooni, noddu 1 1 2. Hadde en jokkude, tiiɗno haal innde maa, diiwal maa, e haala maa.';
    }
    if (l === 'pcm' || l === 'pidgin') {
      return 'Welcome to JusticeLine Africa. Child protection na our number one priority, plus legal help for everybody. If pikin or anybody dey inside danger right now, hang up call 1 1 2. Before we continue, abeg tell us your name, your state, and wetin happen.';
    }
    return 'Welcome to JusticeLine Africa — Child Protection First and Legal Assistance for All. If a child or anyone is in immediate danger, dial 1 1 2. You can speak English, Hausa, Yoruba, Igbo, Fulfulde, or Pidgin. Before we proceed, please tell me your name, your state, and your complaint.';
  }

  /**
   * Converts raw 24kHz 16-bit signed mono PCM (from Gemini TTS) into a standard
   * RIFF WAV file at either 24kHz (HD web audio) or 8kHz (exact telecom PCM WAV
   * required by Voicebip Greeting Audio URL, Vonage stream, and Twilio Play).
   */
  private pcm24kToWavBuffer(pcm24k: Buffer, targetRate: 8000 | 24000 = 8000): Buffer {
    let pcmOut = pcm24k;
    if (targetRate === 8000) {
      // Exact 3:1 integer decimation with 3-tap low-pass smoothing for clean telephone voice
      const totalSamples24k = Math.floor(pcm24k.length / 2);
      const totalSamples8k = Math.floor(totalSamples24k / 3);
      pcmOut = Buffer.alloc(totalSamples8k * 2);
      for (let i = 0; i < totalSamples8k; i++) {
        const idx = i * 3;
        const s0 = pcm24k.readInt16LE(Math.max(0, idx - 1) * 2);
        const s1 = pcm24k.readInt16LE(idx * 2);
        const s2 = pcm24k.readInt16LE(Math.min(totalSamples24k - 1, idx + 1) * 2);
        const filtered = Math.max(-32768, Math.min(32767, (s0 + s1 * 2 + s2) >> 2));
        pcmOut.writeInt16LE(filtered, i * 2);
      }
    }

    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = (targetRate * numChannels * bitsPerSample) / 8;
    const blockAlign = (numChannels * bitsPerSample) / 8;
    const dataSize = pcmOut.length;
    const header = Buffer.alloc(44);
    header.write('RIFF', 0);
    header.writeUInt32LE(36 + dataSize, 4);
    header.write('WAVE', 8);
    header.write('fmt ', 12);
    header.writeUInt32LE(16, 16); // PCM chunk size
    header.writeUInt16LE(1, 20); // PCM format
    header.writeUInt16LE(numChannels, 22);
    header.writeUInt32LE(targetRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitsPerSample, 34);
    header.write('data', 36);
    header.writeUInt32LE(dataSize, 40);
    return Buffer.concat([header, pcmOut]);
  }

  /**
   * Cleans markdown symbols, expands legal/currency abbreviations into natural spoken words,
   * and trims cleanly at a complete sentence boundary (never cutting a word in half on a live call).
   */
  humanizeTextForSpeech(rawText: string, maxChars = 600): string {
    const cleaned = String(rawText || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/[*#_`~>|]/g, '')
      .replace(/\bNGN\s?([0-9,]+)/gi, '$1 Naira')
      .replace(/\bCFRN\b/g, 'Nigerian Constitution')
      .replace(/\bFRSC\b/g, 'Federal Road Safety Corps')
      .replace(/\bSec\.\s*/gi, 'Section ')
      .replace(/---+/g, '. ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length <= maxChars) return cleaned;
    const sliced = cleaned.slice(0, maxChars);
    const lastStop = Math.max(
      sliced.lastIndexOf('. '),
      sliced.lastIndexOf('? '),
      sliced.lastIndexOf('! '),
    );
    return lastStop > Math.floor(maxChars * 0.55)
      ? sliced.slice(0, lastStop + 1).trim()
      : `${sliced.replace(/\s+\S*$/, '').trim()}.`;
  }

  async synthesizeHumanSpeechWav(
    rawText: string,
    lang = 'en',
    targetRate: 8000 | 24000 = 8000,
    emotionalState?: string,
  ): Promise<Buffer> {
    const cleanText = this.humanizeTextForSpeech(rawText, 600);
    if (!cleanText) {
      throw new BadRequestException('Text is required for speech synthesis.');
    }

    const detectedEmotion = emotionalState || this.ai.detectEmotionalState(cleanText);
    const cleanLang = String(lang || 'en').trim().toLowerCase();
    const cacheKey = crypto
      .createHash('sha256')
      .update(`${cleanLang}|${targetRate}|${detectedEmotion}|${cleanText}`)
      .digest('hex');

    const cached = this.ttsAudioCache.get(cacheKey);
    if (cached) return cached;

    const geminiCfg = await this.settings.getDecryptedProviderConfig('GEMINI_AI');
    const apiKey = geminiCfg?.enabled !== false ? geminiCfg?.apiKey : null;
    if (!apiKey) {
      throw new BadRequestException('Google Gemini AI key is not configured for human voice synthesis.');
    }

    const emotionTone =
      detectedEmotion === 'CRYING_OR_PANIC' ||
      detectedEmotion === 'URGENT_TRAUMA' ||
      detectedEmotion === 'SEXUAL_VIOLENCE_SENSITIVE' ||
      detectedEmotion === 'GRIEF_HOPELESS'
        ? 'Use an extra-gentle, deeply compassionate, patient, slow, soothing, dignified human counselor voice to calm a crying, grieving, or traumatized person and make them feel completely safe, respected, and unhurried. '
        : detectedEmotion === 'MEDICAL_PATIENT_CARE'
          ? 'Use a warm, calm, caring, patient-centered human voice showing genuine concern for their health and safety. '
          : detectedEmotion === 'ANGRY_FRUSTRATED'
            ? 'Use a calm, steady, respectful, grounding human voice that gently de-escalates anger and reassures fairness. '
            : detectedEmotion === 'CONFUSED_ANXIOUS' || detectedEmotion === 'DISTRESSED'
              ? 'Use a patient, clear, encouraging, reassuring human counselor voice with unhurried pacing. '
              : detectedEmotion === 'GRATEFUL_RELIEVED'
                ? 'Use a warm, smiling, genuinely kind and encouraging human voice. '
                : 'Use a warm, lively, natural human conversational tone with genuine warmth, patience, and natural breathing pauses. ';

    const styleDirection =
      emotionTone +
      (cleanLang === 'ha' || cleanLang === 'hausa'
        ? 'Speak as a fluent native Hausa human speaker from Kano/Katsina Nigeria with authentic, crystal-clear Hausa rising and falling tones (karin sauti), natural hooked consonants (ɓ, ɗ, ƙ, ƴ), smooth everyday Hausa rhythm, and zero robotic stiffness'
        : cleanLang === 'yo' || cleanLang === 'yoruba'
          ? 'Speak as a fluent native Yorùbá human speaker from Nigeria with authentic high, mid, and low Yorùbá tonal contours, warm respectful delivery, and zero robotic stiffness'
          : cleanLang === 'ig' || cleanLang === 'igbo'
            ? 'Speak as a fluent native Igbo human speaker from Nigeria with authentic Igbo tones, crystal-clear vowels (ị, ọ, ụ, ṅ), warm natural delivery, and zero robotic stiffness'
            : cleanLang === 'ff' || cleanLang === 'fulani' || cleanLang === 'fulfulde'
              ? 'Speak as a fluent native Nigerian Fulfulde (Fulani) human speaker from Katsina/Adamawa with authentic Fulfulde pronunciation (ɓ, ɗ, ƴ, ŋ), calm respectful cadence, and zero robotic stiffness'
              : cleanLang === 'pcm' || cleanLang === 'pidgin'
                ? 'Speak as a fluent, warm Nigerian human speaker speaking natural everyday Nigerian Pidgin with authentic Nigerian rhythm and zero robotic stiffness'
                : cleanLang === 'fr'
                  ? 'Speak as a fluent, warm French human counselor with natural conversational pacing and zero robotic stiffness'
                  : 'Speak as a fluent, warm, empathetic Nigerian English human counselor with natural conversational pacing and zero robotic stiffness');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `${styleDirection}. Read ONLY the exact message below aloud naturally:\n\n${cleanText}`,
                },
              ],
            },
          ],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new BadRequestException(`Human voice TTS failed (HTTP ${res.status}): ${errBody.slice(0, 160)}`);
      }
      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> };
        }>;
      };
      const b64 = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!b64) {
        throw new BadRequestException('Human voice TTS returned empty audio.');
      }
      const pcm24k = Buffer.from(b64, 'base64');
      const wav = this.pcm24kToWavBuffer(pcm24k, targetRate);

      // Keep bounded in-memory cache (up to 40 clips)
      if (this.ttsAudioCache.size >= 40) {
        const firstKey = this.ttsAudioCache.keys().next().value;
        if (firstKey) this.ttsAudioCache.delete(firstKey);
      }
      this.ttsAudioCache.set(cacheKey, wav);
      return wav;
    } finally {
      clearTimeout(timer);
    }
  }
}
