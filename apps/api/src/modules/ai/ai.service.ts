import { Injectable } from '@nestjs/common';
import { loadAppConfig } from '@justiceline/config';
import { AuthUserContext, LegalSourceStatus } from '@justiceline/contracts';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import { SettingsService } from '../settings/settings.service';

export interface StructuredLegalResponse {
  providerStatus: 'GROQ_LIVE' | 'UNCONFIGURED_PROVIDER' | 'PROVIDER_ERROR';
  disclaimer: string;
  jurisdiction: string;
  applicableDate: string;
  factsAssumed: string[];
  verifiedSources: Array<{
    id: string;
    title: string;
    citation: string | null;
    status: string;
    matchedSections: string[];
  }>;
  explanation: string;
  conditions: string[];
  exceptions: string[];
  uncertainty: string;
  nextSteps: string[];
  humanReviewRecommended: boolean;
  urgencyAssessment: 'LOW' | 'STANDARD' | 'HIGH' | 'EMERGENCY';
}

const URGENCY_KEYWORDS = [
  'detained',
  'detention',
  'arrest',
  'police cell',
  'beaten',
  'assault',
  'violence',
  'domestic',
  'child abuse',
  'trafficking',
  'extortion',
  'bribe',
  'gun',
  'threat',
  'court tomorrow',
];

@Injectable()
export class AiOrchestrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly settings: SettingsService,
  ) {}

  private async resolveGroqConfig() {
    const cfg = loadAppConfig();
    const db = await this.settings.getDecryptedProviderConfig('GROQ');
    const enabled = db ? db.enabled !== false : true;
    const apiKey = enabled ? (db?.apiKey || cfg.groq.apiKey) : null;
    const model = db?.model || cfg.groq.model;
    const timeoutMs = Number(db?.timeoutMs || cfg.groq.timeoutMs);
    const temperature = db?.temperature !== undefined ? Number(db.temperature) : 0.1;
    return { apiKey, model, timeoutMs, temperature, configured: Boolean(apiKey) };
  }

  async getProviderStatus() {
    const groq = await this.resolveGroqConfig();
    return {
      provider: 'GROQ',
      configured: groq.configured,
      model: groq.model,
      status: groq.configured ? 'CONFIGURED' : 'UNCONFIGURED',
      note: groq.configured
        ? 'Groq API key active (configured via Master Admin or .env). Live reasoning enabled with verified-source grounding.'
        : 'GROQ_API_KEY is not configured. Configure it in Master Admin -> Master Settings & APIs or .env. AI completions are explicitly marked UNCONFIGURED_PROVIDER and never fabricated.',
    };
  }

  private assessUrgency(text: string): 'LOW' | 'STANDARD' | 'HIGH' | 'EMERGENCY' {
    const lower = text.toLowerCase();
    const hits = URGENCY_KEYWORDS.filter((k) => lower.includes(k));
    if (hits.some((k) => ['violence', 'assault', 'child abuse', 'trafficking', 'gun', 'detention'].includes(k))) {
      return 'EMERGENCY';
    }
    if (hits.length > 0) return 'HIGH';
    return 'STANDARD';
  }

  private async retrieveGroundedSources(countryId: string | undefined, queryText: string) {
    const tokens = queryText
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 4)
      .slice(0, 6);

    const sources = await this.prisma.legalSource.findMany({
      where: {
        ...(countryId ? { countryId } : {}),
        status: { in: [LegalSourceStatus.PUBLISHED_VERIFIED, LegalSourceStatus.UNVERIFIED_TEST_DATA] },
        ...(tokens.length > 0
          ? {
              OR: tokens.flatMap((t) => [
                { title: { contains: t, mode: 'insensitive' as const } },
                {
                  versions: {
                    some: {
                      sections: {
                        some: {
                          OR: [
                            { bodyText: { contains: t, mode: 'insensitive' as const } },
                            { heading: { contains: t, mode: 'insensitive' as const } },
                          ],
                        },
                      },
                    },
                  },
                },
              ]),
            }
          : {}),
      },
      include: {
        versions: {
          where: { isCurrent: true },
          include: { sections: true },
        },
      },
      take: 5,
    });

    return sources.map((s) => ({
      id: s.id,
      title: s.title,
      citation: s.shortCitation,
      status: s.status,
      matchedSections: s.versions.flatMap((v) =>
        v.sections.slice(0, 2).map((sec) => `${sec.sectionNumber}: ${sec.heading || ''} — ${sec.bodyText}`),
      ),
    }));
  }

  async legalAssist(
    user: AuthUserContext | null,
    dto: {
      prompt: string;
      countryId?: string;
      jurisdictionLabel?: string;
      incidentDate?: string;
      preferredLanguage?: string;
      mode?: 'CITIZEN_ASSIST' | 'RIGHTS_POWERS' | 'FRSC_TRAFFIC' | 'LEGAL_RESEARCH';
      caseId?: string;
    },
  ): Promise<StructuredLegalResponse & { conversationId: string }> {
    const groq = await this.resolveGroqConfig();
    const jurisdiction = dto.jurisdictionLabel || 'Nigeria (confirm state/local jurisdiction)';
    const applicableDate = dto.incidentDate || new Date().toISOString().slice(0, 10);
    const urgency = this.assessUrgency(dto.prompt);
    const verifiedSources = await this.retrieveGroundedSources(dto.countryId, dto.prompt);
    const hasVerifiedOfficial = verifiedSources.some(
      (s) => s.status === LegalSourceStatus.PUBLISHED_VERIFIED,
    );

    let providerStatus: StructuredLegalResponse['providerStatus'] = 'UNCONFIGURED_PROVIDER';
    let explanation = '';

    if (groq.configured && groq.apiKey) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), groq.timeoutMs);

        const systemPrompt = [
          'You are the JusticeLine Africa legal information assistant. You are NOT a licensed lawyer and cannot represent users.',
          'NEVER invent laws, case citations, judges, courts, or penalty amounts.',
          'Only cite legal provisions present in the provided retrieved sources; if none are verified official law, explicitly disclose that limitation.',
          'Never encourage obstruction or confrontation with public officers. Give calm, lawful, safety-first guidance.',
        ].join(' ');

        const sourceContext =
          verifiedSources.length > 0
            ? verifiedSources
                .map((s) => `[${s.status}] ${s.title} (${s.citation || 'no citation'}): ${s.matchedSections.join(' | ')}`)
                .join('\n')
            : 'NO VERIFIED LEGAL SOURCES RETRIEVED FOR THIS QUERY.';

        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${groq.apiKey}`,
          },
          body: JSON.stringify({
            model: groq.model,
            temperature: groq.temperature,
            messages: [
              { role: 'system', content: systemPrompt },
              {
                role: 'user',
                content: `Jurisdiction: ${jurisdiction}\nIncident Date: ${applicableDate}\nMode: ${dto.mode || 'CITIZEN_ASSIST'}\nRetrieved Database Records:\n${sourceContext}\n\nUser Question (minimised PII):\n${dto.prompt}`,
              },
            ],
          }),
          signal: controller.signal,
        });
        clearTimeout(timer);

        if (res.ok) {
          const data = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const content = data.choices?.[0]?.message?.content?.trim();
          if (content) {
            providerStatus = 'GROQ_LIVE';
            explanation = content;
          } else {
            providerStatus = 'PROVIDER_ERROR';
            explanation = 'Groq returned an empty response. Please consult a human legal officer.';
          }
        } else {
          providerStatus = 'PROVIDER_ERROR';
          explanation = `Groq provider returned HTTP ${res.status}. Local database search results are shown below without AI generation.`;
        }
      } catch {
        providerStatus = 'PROVIDER_ERROR';
        explanation =
          'Groq provider request timed out or failed. Local verified-source search results are returned without AI generation.';
      }
    } else {
      providerStatus = 'UNCONFIGURED_PROVIDER';
      explanation =
        'Groq AI provider is currently UNCONFIGURED (GROQ_API_KEY is not set in .env). No AI completion was generated or simulated. Relevant records from the local JusticeLine legal database are listed in verifiedSources below.';
    }

    const structured: StructuredLegalResponse = {
      providerStatus,
      disclaimer:
        'JusticeLine Africa AI provides legal information only and is NOT a licensed lawyer. It does not create a lawyer-client relationship.',
      jurisdiction,
      applicableDate,
      factsAssumed: [
        `Jurisdiction stated as: ${jurisdiction}`,
        `Applicable incident date: ${applicableDate}`,
        'Only facts supplied in the user prompt were considered.',
      ],
      verifiedSources,
      explanation,
      conditions: [
        'Legal powers and procedures depend on the exact statute in force on the incident date and the officer’s lawful mandate.',
      ],
      exceptions: [
        'State-level statutes, subsidiary regulations, or subsequent amendments may modify general rules.',
      ],
      uncertainty: hasVerifiedOfficial
        ? 'Confirm whether any recent amendments or court decisions affect these provisions.'
        : 'No officially verified gazetted legal source in the local database matched this query (only UNVERIFIED TEST DATA or no records found). Human legal verification is required.',
      nextSteps: [
        'Document dates, locations, officer badge/agency details, and official notices safely.',
        urgency === 'EMERGENCY' || urgency === 'HIGH'
          ? 'URGENT: Request immediate human support escalation and legal representation.'
          : 'Open a case or request a verified lawyer referral for formal legal advice.',
      ],
      humanReviewRecommended: urgency === 'EMERGENCY' || urgency === 'HIGH' || !hasVerifiedOfficial,
      urgencyAssessment: urgency,
    };

    const conv = await this.prisma.aiConversation.create({
      data: {
        userId: user?.userId ?? null,
        caseId: dto.caseId ?? null,
        countryId: dto.countryId ?? null,
        preferredLanguage: dto.preferredLanguage || 'en',
        mode: dto.mode || 'CITIZEN_ASSIST',
        escalatedToHuman: urgency === 'EMERGENCY',
        messages: {
          create: [
            { role: 'user', content: dto.prompt },
            {
              role: 'assistant',
              content: structured.explanation,
              providerStatus: structured.providerStatus,
              structuredLegal: structured as any,
              verifiedSourceIds: verifiedSources.map((s) => s.id),
            },
          ],
        },
      },
    });

    await this.audit.log({
      actorId: user?.userId ?? null,
      actorRoles: user?.roles ?? [],
      countryId: dto.countryId ?? null,
      action: 'AI_LEGAL_ASSIST_QUERIED',
      resourceType: 'AI_CONVERSATION',
      resourceId: conv.id,
      metadata: { providerStatus, urgency, mode: dto.mode || 'CITIZEN_ASSIST' },
    });

    return { ...structured, conversationId: conv.id };
  }

  /**
   * Dedicated Citizen Rights & Government Powers 7-point structured analysis
   */
  async analyzeInstitutionalPower(
    user: AuthUserContext | null,
    dto: {
      countryId?: string;
      institutionShortName: string;
      actionTaken: string;
      location: string;
      incidentDate?: string;
    },
  ) {
    const inst = await this.prisma.institution.findFirst({
      where: {
        ...(dto.countryId ? { countryId: dto.countryId } : {}),
        OR: [
          { shortName: { equals: dto.institutionShortName, mode: 'insensitive' } },
          { name: { contains: dto.institutionShortName, mode: 'insensitive' } },
        ],
      },
    });

    const assist = await this.legalAssist(user, {
      countryId: dto.countryId,
      jurisdictionLabel: dto.location,
      incidentDate: dto.incidentDate,
      mode: 'RIGHTS_POWERS',
      prompt: `Institution: ${dto.institutionShortName}. Action taken: ${dto.actionTaken}. Location: ${dto.location}. Analyse lawful mandate, officer authority, jurisdiction, conditions, safeguards, and lawful complaint remedies.`,
    });

    return {
      analysisFramework: {
        institutionalIdentity: inst?.name || `${dto.institutionShortName} (verify official agency record)`,
        legalMandate: inst?.mandateSummary || 'Verify enabling statute in the JusticeLine legal database.',
        individualOfficerAuthority:
          'Authority depends on the specific officer’s rank, lawful warrant/statutory power, and official duty status.',
        jurisdiction: dto.location,
        legalConditions: inst?.statutoryLimits || 'Statutory preconditions and constitutional safeguards apply.',
        proceduresAndSafeguards:
          'Remain calm, do not obstruct lawful duty, request official identification/notice where safe, and record details.',
        remediesAndComplaints: inst?.complaintChannels || {
          note: 'File a formal complaint through the agency oversight unit, NHRC, or consult a verified lawyer.',
        },
      },
      isTestInstitutionData: inst?.isTestData ?? true,
      aiGrounding: assist,
    };
  }

  /**
   * English-centred translation architecture using live Groq API (or configured Translation provider)
   * with entity preservation (dates, money, JusticeLine references).
   */
  async translateText(dto: {
    entityType: string;
    entityId: string;
    sourceLanguage: string;
    targetLanguage: string;
    text: string;
  }) {
    const groq = await this.resolveGroqConfig();
    const preservedEntities = {
      dates: dto.text.match(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g) ?? [],
      money: dto.text.match(/(?:NGN|₦|USD|\$|GHS)\s?[\d,]+(?:\.\d+)?/gi) ?? [],
      references: dto.text.match(/\bJL-[A-Z0-9-]+\b/g) ?? [],
    };

    let englishIntermediate: string | null = dto.sourceLanguage === 'en' ? dto.text : null;
    let translatedText = dto.text;
    let providerStatus = 'UNCONFIGURED';
    let uncertaintyFlag = false;

    if (dto.sourceLanguage !== dto.targetLanguage) {
      if (groq.configured && groq.apiKey) {
        try {
          const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${groq.apiKey}`,
            },
            body: JSON.stringify({
              model: groq.model,
              temperature: 0.1,
              messages: [
                {
                  role: 'system',
                  content:
                    'You are a careful legal translator. Preserve all personal names, dates, monetary amounts, statutory citations, and JL-... references verbatim. Return JSON with keys "englishIntermediate" and "translatedText".',
                },
                {
                  role: 'user',
                  content: `Translate from "${dto.sourceLanguage}" via English pivot to "${dto.targetLanguage}":\n${dto.text}`,
                },
              ],
            }),
          });
          if (res.ok) {
            const data = (await res.json()) as {
              choices?: Array<{ message?: { content?: string } }>;
            };
            const raw = data.choices?.[0]?.message?.content?.trim() || '';
            try {
              const parsed = JSON.parse(raw.replace(/^```json\s*|\s*```$/g, ''));
              englishIntermediate = parsed.englishIntermediate || englishIntermediate;
              translatedText = parsed.translatedText || raw;
            } catch {
              translatedText = raw || dto.text;
            }
            providerStatus = 'GROQ_LIVE';
          } else {
            providerStatus = 'PROVIDER_ERROR';
            uncertaintyFlag = true;
            translatedText = `[TRANSLATION_PROVIDER_ERROR HTTP ${res.status}] Original (${dto.sourceLanguage}): ${dto.text}`;
          }
        } catch {
          providerStatus = 'PROVIDER_ERROR';
          uncertaintyFlag = true;
          translatedText = `[TRANSLATION_NETWORK_ERROR] Original (${dto.sourceLanguage}): ${dto.text}`;
        }
      } else {
        providerStatus = 'UNCONFIGURED';
        uncertaintyFlag = true;
        translatedText = `[TRANSLATION_PROVIDER_UNCONFIGURED: Add your Groq or Translation API key in Master Admin -> API Keys & Integrations. Original (${dto.sourceLanguage}): ${dto.text}]`;
      }
    } else {
      providerStatus = 'NO_TRANSLATION_NEEDED';
    }

    const record = await this.prisma.translationRecord.create({
      data: {
        entityType: dto.entityType,
        entityId: dto.entityId,
        sourceLanguage: dto.sourceLanguage,
        targetLanguage: dto.targetLanguage,
        originalText: dto.text,
        englishIntermediate,
        translatedText,
        preservedEntities,
        uncertaintyFlag,
        humanInterpreterNeeded: uncertaintyFlag,
        providerStatus,
      },
    });

    return {
      ...record,
      disclaimer:
        'Machine translation is NOT certified legal translation. Request a human interpreter for critical legal proceedings.',
    };
  }

  async saveResearchSession(
    user: AuthUserContext,
    dto: { title: string; queryText: string; countryId?: string; researchNotes?: string },
  ) {
    return this.prisma.legalResearchSession.create({
      data: {
        userId: user.userId,
        countryId: dto.countryId ?? null,
        title: dto.title,
        queryText: dto.queryText,
        researchNotes: dto.researchNotes,
      },
    });
  }

  async listResearchSessions(user: AuthUserContext) {
    return this.prisma.legalResearchSession.findMany({
      where: { userId: user.userId },
      orderBy: { updatedAt: 'desc' },
    });
  }
}
