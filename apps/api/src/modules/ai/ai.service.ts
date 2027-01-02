import { Injectable } from '@nestjs/common';
import { loadAppConfig } from '@justiceline/config';
import { AuthUserContext, LegalSourceStatus } from '@justiceline/contracts';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import { SettingsService } from '../settings/settings.service';
import {
  computeCitationGroundingScore,
  redactOutboundPii,
} from '../../common/privacy-redactor.util';

export interface StructuredLegalResponse {
  providerStatus:
    | 'GROQ_LIVE'
    | 'NVIDIA_NIM_LIVE'
    | 'GEMINI_LIVE'
    | 'OPENAI_LIVE'
    | 'ANTHROPIC_LIVE'
    | 'UNCONFIGURED_PROVIDER'
    | 'PROVIDER_ERROR';
  providerUsed: string | null;
  routingStrategy?: string;
  detectedLanguage?: string;
  emotionalState?:
    | 'CALM'
    | 'DISTRESSED'
    | 'CRYING_OR_PANIC'
    | 'URGENT_TRAUMA'
    | 'SEXUAL_VIOLENCE_SENSITIVE'
    | 'MEDICAL_PATIENT_CARE'
    | 'ANGRY_FRUSTRATED'
    | 'GRIEF_HOPELESS'
    | 'CONFUSED_ANXIOUS'
    | 'GRATEFUL_RELIEVED';
  failoverAttempts: Array<{ provider: string; status: string }>;
  privacyProtection: {
    outboundPiiRedactedCount: number;
    redactedTypes: string[];
  };
  citationVerification: {
    groundingScorePct: number;
    status: 'VERIFIED_GROUNDED' | 'PARTIAL_UNVERIFIED_TEST' | 'UNGROUNDED_HUMAN_REQUIRED';
  };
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

interface AiProviderCandidate {
  key: 'GROQ' | 'NVIDIA_NIM' | 'GEMINI_AI' | 'OPENAI_AI' | 'ANTHROPIC_AI';
  liveLabel: 'GROQ_LIVE' | 'NVIDIA_NIM_LIVE' | 'GEMINI_LIVE' | 'OPENAI_LIVE' | 'ANTHROPIC_LIVE';
  priority: number;
  apiKey: string;
  model: string;
  timeoutMs: number;
  temperature: number;
  apiBaseUrl?: string;
  enableThinking?: boolean;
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

  /**
   * Resolves ALL enabled + configured AI providers ordered by Master Admin failover priority:
   * Groq -> Google Gemini -> OpenAI -> Anthropic (fully configurable in Master Admin).
   */
  private async resolveOrderedAiProviders(): Promise<AiProviderCandidate[]> {
    const cfg = loadAppConfig();
    const [groqDb, nvidiaDb, geminiDb, openaiDb, anthropicDb] = await Promise.all([
      this.settings.getDecryptedProviderConfig('GROQ'),
      this.settings.getDecryptedProviderConfig('NVIDIA_NIM'),
      this.settings.getDecryptedProviderConfig('GEMINI_AI'),
      this.settings.getDecryptedProviderConfig('OPENAI_AI'),
      this.settings.getDecryptedProviderConfig('ANTHROPIC_AI'),
    ]);

    const list: AiProviderCandidate[] = [];

    const groqEnabled = groqDb ? groqDb.enabled !== false : true;
    const groqKey = groqEnabled ? groqDb?.apiKey || cfg.groq.apiKey : null;
    if (groqKey) {
      list.push({
        key: 'GROQ',
        liveLabel: 'GROQ_LIVE',
        priority: Number(groqDb?.priority || 1),
        apiKey: groqKey,
        model: groqDb?.model || cfg.groq.model,
        timeoutMs: Number(groqDb?.timeoutMs || cfg.groq.timeoutMs),
        temperature: groqDb?.temperature !== undefined ? Number(groqDb.temperature) : 0.1,
      });
    }

    if (nvidiaDb && nvidiaDb.enabled !== false && nvidiaDb.apiKey) {
      list.push({
        key: 'NVIDIA_NIM',
        liveLabel: 'NVIDIA_NIM_LIVE',
        priority: Number(nvidiaDb.priority || 2),
        apiKey: nvidiaDb.apiKey,
        model: nvidiaDb.model || 'nvidia/nemotron-3.5-super-vl-120b-a12b',
        apiBaseUrl: String(nvidiaDb.apiBaseUrl || 'https://integrate.api.nvidia.com/v1').replace(/\/+$/, ''),
        enableThinking: Boolean(nvidiaDb.enableThinking),
        timeoutMs: Number(nvidiaDb.timeoutMs || 30000),
        temperature: nvidiaDb.temperature !== undefined ? Number(nvidiaDb.temperature) : 0.2,
      });
    }

    if (geminiDb && geminiDb.enabled !== false && geminiDb.apiKey) {
      list.push({
        key: 'GEMINI_AI',
        liveLabel: 'GEMINI_LIVE',
        priority: Number(geminiDb.priority || 3),
        apiKey: geminiDb.apiKey,
        model: geminiDb.model || 'gemini-2.5-flash',
        timeoutMs: Number(geminiDb.timeoutMs || 20000),
        temperature: 0.1,
      });
    }

    if (openaiDb && openaiDb.enabled !== false && openaiDb.apiKey) {
      list.push({
        key: 'OPENAI_AI',
        liveLabel: 'OPENAI_LIVE',
        priority: Number(openaiDb.priority || 4),
        apiKey: openaiDb.apiKey,
        model: openaiDb.model || 'gpt-4o-mini',
        timeoutMs: Number(openaiDb.timeoutMs || 20000),
        temperature: 0.1,
      });
    }

    if (anthropicDb && anthropicDb.enabled !== false && anthropicDb.apiKey) {
      list.push({
        key: 'ANTHROPIC_AI',
        liveLabel: 'ANTHROPIC_LIVE',
        priority: Number(anthropicDb.priority || 5),
        apiKey: anthropicDb.apiKey,
        model: anthropicDb.model || 'claude-3-5-sonnet-latest',
        timeoutMs: Number(anthropicDb.timeoutMs || 20000),
        temperature: 0.1,
      });
    }

    return list.sort((a, b) => a.priority - b.priority);
  }

  private async callSingleProvider(
    cand: AiProviderCandidate,
    systemPrompt: string,
    userPrompt: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }> = [],
  ): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cand.timeoutMs);
    const trimmedHistory = history.slice(-8);
    try {
      if (cand.key === 'GROQ' || cand.key === 'OPENAI_AI' || cand.key === 'NVIDIA_NIM') {
        const endpoint =
          cand.key === 'GROQ'
            ? 'https://api.groq.com/openai/v1/chat/completions'
            : cand.key === 'NVIDIA_NIM'
              ? `${cand.apiBaseUrl || 'https://integrate.api.nvidia.com/v1'}/chat/completions`
              : 'https://api.openai.com/v1/chat/completions';
        const payload: Record<string, unknown> = {
          model: cand.model,
          temperature: cand.temperature,
          messages: [
            { role: 'system', content: systemPrompt },
            ...trimmedHistory,
            { role: 'user', content: userPrompt },
          ],
        };
        if (cand.key === 'NVIDIA_NIM') {
          payload.max_tokens = 2048;
          payload.top_p = 0.95;
          if (cand.enableThinking) {
            payload.chat_template_kwargs = { enable_thinking: true };
          }
        }
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cand.apiKey}`,
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP_${res.status}`);
        const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (!text) throw new Error('EMPTY_RESPONSE');
        return text;
      }

      if (cand.key === 'GEMINI_AI') {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cand.model)}:generateContent?key=${encodeURIComponent(cand.apiKey)}`;
        const contents = [
          ...trimmedHistory.map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }],
          })),
          { role: 'user', parts: [{ text: userPrompt }] },
        ];
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: cand.temperature },
          }),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP_${res.status}`);
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (!text) throw new Error('EMPTY_RESPONSE');
        return text;
      }

      // ANTHROPIC_AI
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': cand.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: cand.model,
          max_tokens: 1024,
          temperature: cand.temperature,
          system: systemPrompt,
          messages: [...trimmedHistory, { role: 'user', content: userPrompt }],
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP_${res.status}`);
      const data = (await res.json()) as { content?: Array<{ text?: string }> };
      const text = data.content?.[0]?.text?.trim();
      if (!text) throw new Error('EMPTY_RESPONSE');
      return text;
    } finally {
      clearTimeout(timer);
    }
  }

  private roundRobinCursor = 0;

  /**
   * Detects Hausa, Yoruba, Igbo, Fulfulde, Pidgin, or French using WHOLE-WORD boundaries
   * (never raw substring `.includes()`, which falsely matched "Zainab"/"criminal" as Hausa "ina"
   * or "tomorrow" as Yoruba "omo" or "unwanted" as Igbo "nwa"!).
   */
  private detectLanguage(requestedLang?: string, text = ''): string {
    const req = (requestedLang || '').trim().toLowerCase();
    if (req && req !== 'en' && req !== 'english') return req;

    const lower = text.toLowerCase();
    const hasWord = (words: string[]) =>
      words.some((w) => {
        const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`(?:^|[\\s.,!?;:'"()\\-])${escaped}(?:$|[\\s.,!?;:'"()\\-])`, 'i').test(lower);
      });

    const fulaniSignals = [
      'jam waali', 'no mbadda', 'fulfulde', 'fulani', 'pullo', 'ɓiɗɗo', 'biddo', 'ballal',
      'laawol', 'mi yiɗi', 'mi yidi', 'miɗo', 'mido', 'hakke', 'suudu', 'sukaaɓe', 'sukaabe',
      'innde am', 'diiwal', 'waylu demngal',
    ];
    if (hasWord(fulaniSignals)) return 'ff';

    const hausaSignals = [
      'sannu', 'yaya', 'ina', 'dan sanda', 'ɗan sanda', 'yaro', 'yara', 'fyade', 'fyaɗe', 'kotu', 'lauya',
      'hakki', 'hakkina', 'taimako', 'mota', 'zalunci', 'kama ni', 'bashi', 'gida',
      'magana', 'shari\'a', 'doka', 'dokar', 'aure', 'iyali', 'hausa', 'canja harshe', 'sunana', 'daga',
    ];
    if (hasWord(hausaSignals)) return 'ha';

    const yorubaSignals = [
      'bawo', 'báwo', 'olopa', 'ọlọpa', 'omo', 'ọmọ', 'ifinipabanilopo', 'ile ejo',
      'agbejoro', 'iranlowo', 'yoruba', 'yorùbá', 'ẹ jọwọ', 'e jowo', 'eto mi', 'oruko mi',
    ];
    if (hasWord(yorubaSignals)) return 'yo';

    const igboSignals = [
      'ndewo', 'ndị uwe ojii', 'ndi uwe ojii', 'nwa', 'ikpe', 'onye ọka iwu',
      'enyemaka', 'igbo', 'biko', 'ikike m', 'ụmụaka', 'umuaka', 'aha m',
    ];
    if (hasWord(igboSignals)) return 'ig';

    const pidginSignals = [
      'abeg', 'wetin', 'pikin', 'wahala', 'na my right', 'police dey', 'dem arrest', 'pidgin', 'how far', 'my name na',
    ];
    if (hasWord(pidginSignals)) return 'pcm';

    const frenchSignals = ['bonjour', 'avocat', 'enfant', 'droits', 'tribunal', 'français', 'je m appelle', 'je m\'appelle'];
    if (hasWord(frenchSignals)) return 'fr';

    return req || 'en';
  }

  /**
   * Language-Specialist & Task-Specialist Multi-AI Router:
   * Assigns each language & task to the AI provider that excels most at it,
   * while preserving automatic failover across ALL live providers if any one fails:
   * - Hausa (ha), Yorùbá (yo), Igbo (ig), Fulfulde (ff): Google Gemini 2.5 Flash FIRST
   *   (strongest native African-language grammar, diacritics & tonal orthography) -> NVIDIA -> Groq
   * - French (fr) & Deep Legal Research (LEGAL_RESEARCH): NVIDIA Nemotron 3.5 Super VL 120B FIRST
   *   (strongest deep multi-statute legal reasoning & French) -> Gemini -> Groq
   * - English (en) & Nigerian Pidgin (pcm) Live Voice / Citizen Assist: Groq Llama 3.3 70B FIRST
   *   (sub-second live voice speed & natural everyday Nigerian Pidgin/English) -> Gemini -> NVIDIA
   */
  private selectSmartOrderedProviders(
    candidates: AiProviderCandidate[],
    detectedLang: string,
    mode?: string,
  ): { ordered: AiProviderCandidate[]; strategy: string } {
    if (candidates.length <= 1) {
      return { ordered: candidates, strategy: 'SINGLE_ACTIVE_PROVIDER' };
    }

    const lang = detectedLang.toLowerCase();
    const byKey = (k: AiProviderCandidate['key']) => candidates.filter((c) => c.key === k);
    const rest = (exclude: AiProviderCandidate['key'][]) =>
      candidates.filter((c) => !exclude.includes(c.key));

    // 1. Native Nigerian / West African tonal languages -> Google Gemini FIRST
    if (['ha', 'hausa', 'yo', 'yoruba', 'ig', 'igbo', 'ff', 'fulani', 'fulfulde', 'tw', 'ee'].includes(lang)) {
      return {
        ordered: [...byKey('GEMINI_AI'), ...byKey('NVIDIA_NIM'), ...byKey('GROQ'), ...rest(['GEMINI_AI', 'NVIDIA_NIM', 'GROQ'])],
        strategy: `LANGUAGE_SPECIALIST (${lang.toUpperCase()} -> GEMINI_AI_PRIMARY)`,
      };
    }

    // 2. French OR Deep Legal Research -> NVIDIA Nemotron 3.5 Super VL 120B FIRST
    if (lang === 'fr' || lang === 'french' || mode === 'LEGAL_RESEARCH') {
      return {
        ordered: [...byKey('NVIDIA_NIM'), ...byKey('GEMINI_AI'), ...byKey('GROQ'), ...rest(['NVIDIA_NIM', 'GEMINI_AI', 'GROQ'])],
        strategy: `LANGUAGE_SPECIALIST (${(mode === 'LEGAL_RESEARCH' ? 'LEGAL_RESEARCH' : lang).toUpperCase()} -> NVIDIA_NEMOTRON_PRIMARY)`,
      };
    }

    // 3. Nigerian Pidgin & Live Conversational English -> Groq Llama 3.3 70B FIRST (ultra-fast voice latency)
    if (['pcm', 'pidgin', 'en', 'english'].includes(lang)) {
      return {
        ordered: [...byKey('GROQ'), ...byKey('GEMINI_AI'), ...byKey('NVIDIA_NIM'), ...rest(['GROQ', 'GEMINI_AI', 'NVIDIA_NIM'])],
        strategy: `LANGUAGE_SPECIALIST (${lang.toUpperCase()} -> GROQ_ULTRA_FAST_PRIMARY)`,
      };
    }

    // Fallback: balanced shuffle across all configured providers
    const offset = (this.roundRobinCursor++ + Math.floor(Math.random() * candidates.length)) % candidates.length;
    const rotated = [...candidates.slice(offset), ...candidates.slice(0, offset)];
    return {
      ordered: rotated,
      strategy: 'BALANCED_SHUFFLE_FAILOVER',
    };
  }

  /**
   * Executes an AI completion with language-specialist routing and automatic failover.
   */
  private async executeWithAiFailover(
    systemPrompt: string,
    userPrompt: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }> = [],
    detectedLang = 'en',
    mode?: string,
  ): Promise<{
    providerStatus: StructuredLegalResponse['providerStatus'];
    providerUsed: string | null;
    routingStrategy: string;
    content: string | null;
    attempts: Array<{ provider: string; status: string }>;
  }> {
    const rawCandidates = await this.resolveOrderedAiProviders();
    if (rawCandidates.length === 0) {
      return {
        providerStatus: 'UNCONFIGURED_PROVIDER',
        providerUsed: null,
        routingStrategy: 'UNCONFIGURED',
        content: null,
        attempts: [],
      };
    }

    const { ordered: candidates, strategy } = this.selectSmartOrderedProviders(
      rawCandidates,
      detectedLang,
      mode,
    );

    const attempts: Array<{ provider: string; status: string }> = [];
    for (const cand of candidates) {
      try {
        const content = await this.callSingleProvider(cand, systemPrompt, userPrompt, history);
        attempts.push({ provider: cand.key, status: 'SUCCESS' });
        return {
          providerStatus: cand.liveLabel,
          providerUsed: cand.key,
          routingStrategy: strategy,
          content,
          attempts,
        };
      } catch (err: any) {
        attempts.push({
          provider: cand.key,
          status: `FAILED_FAILOVER (${err?.message || 'error'})`,
        });
      }
    }

    return {
      providerStatus: 'PROVIDER_ERROR',
      providerUsed: null,
      routingStrategy: strategy,
      content: null,
      attempts,
    };
  }

  async getProviderStatus() {
    const ordered = await this.resolveOrderedAiProviders();
    return {
      failoverChain: ordered.map((p) => ({
        provider: p.key,
        priority: p.priority,
        model: p.model,
        status: 'CONFIGURED',
      })),
      configuredCount: ordered.length,
      primaryProvider: ordered[0]?.key || null,
      status: ordered.length > 0 ? 'CONFIGURED' : 'UNCONFIGURED',
      note:
        ordered.length > 0
          ? `Multi-AI failover active (${ordered.map((p) => p.key).join(' -> ')}). If one provider fails or hits quota, the next takes over automatically.`
          : 'No AI provider key is configured yet. Add Groq, Google Gemini, OpenAI, or Anthropic in Master Admin -> API Keys & Integrations.',
    };
  }

  private assessUrgency(text: string): 'LOW' | 'STANDARD' | 'HIGH' | 'EMERGENCY' {
    const lower = text.toLowerCase();
    const hits = URGENCY_KEYWORDS.filter((k) => lower.includes(k));
    if (
      hits.some((k) => ['violence', 'assault', 'child abuse', 'trafficking', 'gun', 'detention'].includes(k)) ||
      lower.includes('raped') ||
      lower.includes('fyade') ||
      lower.includes('fyaɗe') ||
      lower.includes('torture')
    ) {
      return 'EMERGENCY';
    }
    if (hits.length > 0) return 'HIGH';
    return 'STANDARD';
  }

  /**
   * Detects the full spectrum of human emotions across English, Hausa, Yorùbá, Igbo,
   * Fulfulde, Nigerian Pidgin, and French so both AI text and human voice TTS adapt
   * with authentic patience, warmth, dignity, and trauma-informed care.
   */
  detectEmotionalState(
    text: string,
  ):
    | 'CALM'
    | 'DISTRESSED'
    | 'CRYING_OR_PANIC'
    | 'URGENT_TRAUMA'
    | 'SEXUAL_VIOLENCE_SENSITIVE'
    | 'MEDICAL_PATIENT_CARE'
    | 'ANGRY_FRUSTRATED'
    | 'GRIEF_HOPELESS'
    | 'CONFUSED_ANXIOUS'
    | 'GRATEFUL_RELIEVED' {
    const lower = String(text || '').toLowerCase();

    const sexualTraumaSignals = [
      'raped', 'rape', 'sexual assault', 'sexual abuse', 'molested', 'defiled', 'defilement',
      'touched inappropriately', 'harassed sexually', 'fyade', 'fyaɗe', 'cin zarafi',
      'ifinipabanilopo', 'ifipabanilopo', 'mmeko nwoke', 'sexual', 'sexually',
    ];
    if (sexualTraumaSignals.some((w) => lower.includes(w))) return 'SEXUAL_VIOLENCE_SENSITIVE';

    const medicalSignals = [
      'bleeding', 'injured', 'wound', 'hospital', 'doctor', 'pain', 'hurt badly', 'broken bone',
      'pregnant', 'sick', 'patient', 'ciwo', 'jini', 'asibiti', 'rauni', 'ogbe', 'meru ahu',
    ];
    if (medicalSignals.some((w) => lower.includes(w))) return 'MEDICAL_PATIENT_CARE';

    const traumaSignals = [
      'child abuse', 'abused', 'beaten', 'beating', 'torture', 'threatened to kill',
      'hurt my child', 'assaulted', 'domestic violence', 'kidnapped', 'trafficking',
    ];
    if (traumaSignals.some((w) => lower.includes(w))) return 'URGENT_TRAUMA';

    const cryingSignals = [
      'crying', 'cry', 'sobbing', 'tears', 'scared', 'afraid', 'terrified', 'shaking', 'panic',
      'help me', 'please help', 'ina kuka', 'kuka', 'tsoro', 'na ji tsoro', 'taimake ni',
      'ẹkún', 'ekun', 'ibẹ̀rù', 'iberu', 'akwa', 'egwu', 'wullude', 'kulol',
      'dey cry', 'fear dey', 'je pleure', "j'ai peur",
    ];
    if (cryingSignals.some((w) => lower.includes(w))) return 'CRYING_OR_PANIC';

    const griefSignals = [
      'died', 'killed', 'lost my', 'hopeless', 'give up', 'devastated', 'heartbroken',
      'mutuwa', 'rasuwa', 'bakin ciki', 'baƙin ciki', 'ibanuje', 'mwute',
    ];
    if (griefSignals.some((w) => lower.includes(w))) return 'GRIEF_HOPELESS';

    const angerSignals = [
      'angry', 'furious', 'unfair', 'cheated', 'extortion', 'bribe', 'wicked', 'corrupt',
      'fushi', 'zalunci', 'cuta', 'ibinu', 'iwe', 'vex', 'vexed',
    ];
    if (angerSignals.some((w) => lower.includes(w))) return 'ANGRY_FRUSTRATED';

    const confusedSignals = [
      'confused', 'don\'t understand', 'dont understand', 'unsure', 'worried', 'nervous',
      'ban gane ba', 'rudani', 'damuwa', 'wahala', 'nsogbu',
    ];
    if (confusedSignals.some((w) => lower.includes(w))) return 'CONFUSED_ANXIOUS';

    const gratefulSignals = [
      'thank you', 'thanks', 'appreciate', 'grateful', 'relieved', 'nagode', 'na gode',
      'e se', 'ẹ ṣé', 'daalu', 'daalụ', 'useko', 'barka',
    ];
    if (gratefulSignals.some((w) => lower.includes(w))) return 'GRATEFUL_RELIEVED';

    const distressSignals = ['upset', 'arrested', 'detained', 'matsala', 'danger', 'threat'];
    if (distressSignals.some((w) => lower.includes(w))) return 'DISTRESSED';

    return 'CALM';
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
        versions: { where: { isCurrent: true }, include: { sections: true } },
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
      conversationHistory?: Array<{ role: 'user' | 'assistant'; content: string }>;
    },
  ): Promise<StructuredLegalResponse & { conversationId: string }> {
    const jurisdiction = dto.jurisdictionLabel || 'Nigeria (confirm state/local jurisdiction)';
    const applicableDate = dto.incidentDate || new Date().toISOString().slice(0, 10);
    const urgency = this.assessUrgency(dto.prompt);
    const emotionalState = this.detectEmotionalState(dto.prompt);
    const verifiedSources = await this.retrieveGroundedSources(dto.countryId, dto.prompt);
    const hasVerifiedOfficial = verifiedSources.some(
      (s) => s.status === LegalSourceStatus.PUBLISHED_VERIFIED,
    );

    const detectedLang = this.detectLanguage(dto.preferredLanguage, dto.prompt);
    const langInstruction =
      detectedLang === 'ha' || detectedLang === 'hausa'
        ? 'IMPORTANT HAUSA HUMANIZED FLUENCY RULE: The user is speaking HAUSA. Respond in 100% pure, fluent, natural, everyday Standard Hausa (Kano/Katsina dialect) as a warm, caring Nigerian human counselor speaks aloud — NEVER literal word-for-word English translation, NEVER stiff robotic headers or markdown symbols (no **, ###, or ---). Use proper Hausa orthography with hooked letters (ɓ, ɗ, ƙ, ƴ/\'y), warm respectful Hausa phrasing, natural short spoken sentences, and clear commas/full stops so Hausa rising and falling tones (karin sauti) sound completely human. Keep official Nigerian Act names, section numbers, and Naira amounts accurate.'
        : detectedLang === 'ff' || detectedLang === 'fulani' || detectedLang === 'fulfulde'
          ? 'IMPORTANT FULFULDE (FULANI) HUMANIZED FLUENCY RULE: Respond in 100% pure, fluent, warm Nigerian Fulfulde (Katsina/Adamawa/Sokoto Fulfulde) as a caring native Fulfulde speaker talks aloud — NEVER mix in Hausa or robotic English headers (no **, ###, ---). Use proper Fulfulde orthography (ɓ, ɗ, ƴ, ŋ) and natural, rhythmic, short spoken sentences while keeping official Nigerian Act titles and section numbers exact.'
          : detectedLang === 'yo' || detectedLang === 'yoruba'
            ? 'IMPORTANT YORÙBÁ HUMANIZED FLUENCY RULE: Respond in 100% pure, fluent, idiomatic Yorùbá as a warm, respectful native Yorùbá speaker talks aloud — NO robotic markdown headers (no **, ###, ---). Use complete Yorùbá tonal diacritics (à, á, è, é, ẹ, ọ, ṣ) and natural conversational sentences so rising, mid, and falling tones sound completely human, while keeping official Act titles and section numbers exact.'
            : detectedLang === 'ig' || detectedLang === 'igbo'
              ? 'IMPORTANT IGBO HUMANIZED FLUENCY RULE: Respond in 100% pure, fluent, natural Igbo as a warm, respectful native Igbo speaker talks aloud — NO robotic markdown headers (no **, ###, ---). Use proper Igbo orthography (ị, ọ, ụ, ṅ) and smooth conversational sentences so Igbo pronunciation sounds completely human, while keeping official Act titles and section numbers exact.'
              : detectedLang === 'pcm' || detectedLang === 'pidgin'
                ? 'IMPORTANT NIGERIAN PIDGIN HUMANIZED FLUENCY RULE: Respond in fluent, warm, natural everyday Nigerian Pidgin as a caring Nigerian counselor talks aloud — NO robotic markdown headers (no **, ###, ---). Keep sentences smooth, clear, respectful, and easy to hear on a phone call while keeping official Nigerian Act names, section numbers, and Naira amounts exact.'
                : detectedLang === 'fr'
                  ? 'IMPORTANT FRENCH HUMANIZED FLUENCY RULE: Respond in fluent, warm, natural spoken French without robotic markdown symbols (no **, ###, ---), keeping official Act titles and section numbers accurate.'
                  : 'IMPORTANT ENGLISH HUMANIZED FLUENCY RULE: Respond in warm, fluent, natural conversational Nigerian English as a caring human counselor speaks aloud — avoid robotic markdown symbols (no **, ###, ---) so it sounds completely natural when spoken on a phone call, while keeping official Nigerian Act names, section numbers, and Naira amounts exact.';

    const emotionInstruction =
      emotionalState === 'SEXUAL_VIOLENCE_SENSITIVE'
        ? 'SENSITIVE SEXUAL-VIOLENCE & DIGNITY CARE: The caller is reporting a sensitive sexual offence or gender-based violence. Respond with the deepest human compassion, patience, dignity, and zero shame or blame. First calm them gently ("Please take a slow breath — what happened is NOT your fault, there is zero shame in speaking here, and you are safe with us"). Gently let them explain in plain, respectful words at their own pace so a genuine legal report is recorded (never ask intrusive or graphic questions beyond essential safety/legal facts). Reassure them clearly that under Nigeria’s VAPP Act 2015 and Child’s Rights Act, sexual offences are grave crimes punishable by law, advise prompt confidential medical care & evidence preservation, and offer immediate connection to a verified lawyer.'
        : emotionalState === 'MEDICAL_PATIENT_CARE'
          ? 'PATIENT-CENTERED MEDICAL & PHYSICAL CARE EMPATHY: The caller reports physical injury, pain, or medical distress. Express warm, patient human concern for their physical wellbeing first, advise calling 112 or visiting the nearest hospital immediately if injured or bleeding, and patiently reassure them their legal report is safely recorded for follow-up once they are safe.'
          : emotionalState === 'CRYING_OR_PANIC' || emotionalState === 'URGENT_TRAUMA'
            ? 'CRITICAL TRAUMA-INFORMED EMPATHY & JUSTICE REASSURANCE: The caller appears to be crying, frightened, or experiencing serious trauma. Start IMMEDIATELY with 1-2 gentle, warm, deeply calming sentences in their own language (e.g., "Please take a slow breath — you are safe speaking with us, you are not alone, and we are listening with patience and care"). Cool them down first until they feel steady before legal details. Reassure them truthfully that under Nigerian law (Child’s Rights Act, VAPP Act 2015, Anti-Torture Act 2017, Police Act 2020, and CFRN 1999), offences committed against them or their child are serious crimes that can be formally reported, investigated, and prosecuted in court — and everything they share is recorded with a Reference Number.'
            : emotionalState === 'GRIEF_HOPELESS'
              ? 'GRIEF & COMPASSIONATE CARE: Express sincere, warm human condolence and steady emotional support in their own language. Remind them gently that they are not alone, take all the time they need, and outline calm lawful next steps.'
              : emotionalState === 'ANGRY_FRUSTRATED'
                ? 'CALM DE-ESCALATION FOR ANGER/FRUSTRATION: Validate their frustration with calm, steady patience without escalating conflict. Reassure them that Nigerian law protects their rights and guide them calmly through lawful documentation and remedies.'
                : emotionalState === 'CONFUSED_ANXIOUS'
                  ? 'PATIENT GUIDANCE FOR CONFUSION/ANXIETY: Reassure them warmly that there are no silly questions, explain step by step in simple everyday words without heavy jargon, and check that they feel clear and comfortable.'
                  : emotionalState === 'GRATEFUL_RELIEVED'
                    ? 'WARM HUMAN GRATITUDE RESPONSE: Respond with genuine warmth, kindness, and encouragement, confirming JusticeLine Africa is always here whenever they need help.'
                    : emotionalState === 'DISTRESSED'
                      ? 'EMPATHY INSTRUCTION: Begin with a brief, calm, reassuring acknowledgement of the caller’s stress in their own language, assure them their rights are protected under Nigerian law and recorded with a Reference Number, then give clear steps.'
                      : 'TONE INSTRUCTION: Speak with warm, patient, natural human empathy, respect, and clarity.';

    const systemPrompt = [
      'You are the JusticeLine Africa legal information assistant. Child Protection is our default highest priority, and you answer legal questions across ALL legal fields and activities (child protection, criminal law, arrest & bail, Nigeria Police Act 2020, FRSC road safety & penalties, domestic/sexual violence & VAPP Act, family & marriage, land & property, employment & labour, contracts & debt, cybercrime, NDPA data privacy, and constitutional/human rights).',
      'You are NOT a licensed lawyer and cannot represent users in court.',
      'NEVER invent laws, case citations, judges, courts, or penalty amounts.',
      'NEVER investigate child abuse allegations, determine guilt, confront alleged perpetrators, or make final safeguarding decisions.',
      'Only cite legal provisions present in the provided retrieved sources; if none are verified official law, explicitly disclose that limitation.',
      'Never encourage obstruction or confrontation with public officers. Give calm, lawful, safety-first guidance.',
      emotionInstruction,
      langInstruction,
    ]
      .filter(Boolean)
      .join(' ');

    const sourceContext =
      verifiedSources.length > 0
        ? verifiedSources
            .map((s) => `[${s.status}] ${s.title} (${s.citation || 'no citation'}): ${s.matchedSections.join(' | ')}`)
            .join('\n')
        : 'NO VERIFIED LEGAL SOURCES RETRIEVED FOR THIS QUERY.';

    const pii = redactOutboundPii(dto.prompt);
    const citationCheck = computeCitationGroundingScore(verifiedSources);
    const userPrompt = `Jurisdiction: ${jurisdiction}\nDetected Language: ${detectedLang}\nIncident Date: ${applicableDate}\nMode: ${dto.mode || 'CITIZEN_ASSIST'}\nRetrieved Database Records:\n${sourceContext}\n\nUser Question (PII automatically redacted):\n${pii.redactedText}`;

    const aiRun = await this.executeWithAiFailover(
      systemPrompt,
      userPrompt,
      dto.conversationHistory || [],
      detectedLang,
      dto.mode,
    );

    let explanation = aiRun.content || '';
    if (aiRun.providerStatus === 'UNCONFIGURED_PROVIDER') {
      explanation =
        'No AI provider (Groq, NVIDIA Nemotron, Google Gemini, OpenAI, or Anthropic) is currently configured. Add at least one API key in Master Admin -> API Keys & Integrations. Relevant local database records are listed below without AI fabrication.';
    } else if (aiRun.providerStatus === 'PROVIDER_ERROR') {
      explanation =
        'All configured AI providers failed or timed out during failover. Local verified-source search results are returned safely without AI fabrication.';
    }

    const structured: StructuredLegalResponse = {
      providerStatus: aiRun.providerStatus,
      providerUsed: aiRun.providerUsed,
      routingStrategy: aiRun.routingStrategy,
      detectedLanguage: detectedLang,
      emotionalState,
      failoverAttempts: aiRun.attempts,
      privacyProtection: {
        outboundPiiRedactedCount: pii.redactionCount,
        redactedTypes: pii.redactedTypes,
      },
      citationVerification: {
        groundingScorePct: citationCheck.scorePct,
        status: citationCheck.label,
      },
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
      metadata: {
        providerStatus: aiRun.providerStatus,
        providerUsed: aiRun.providerUsed,
        urgency,
        mode: dto.mode || 'CITIZEN_ASSIST',
      },
    });

    return { ...structured, conversationId: conv.id };
  }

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

  async translateText(dto: {
    entityType: string;
    entityId: string;
    sourceLanguage: string;
    targetLanguage: string;
    text: string;
  }) {
    const preservedEntities = {
      dates: dto.text.match(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g) ?? [],
      money: dto.text.match(/(?:NGN|₦|USD|\$|GHS)\s?[\d,]+(?:\.\d+)?/gi) ?? [],
      references: dto.text.match(/\bJL-[A-Z0-9-]+\b/g) ?? [],
    };

    let englishIntermediate: string | null = dto.sourceLanguage === 'en' ? dto.text : null;
    let translatedText = dto.text;
    let providerStatus = 'NO_TRANSLATION_NEEDED';
    let uncertaintyFlag = false;

    if (dto.sourceLanguage !== dto.targetLanguage) {
      const run = await this.executeWithAiFailover(
        'You are a careful legal translator. Preserve all personal names, dates, monetary amounts, statutory citations, and JL-... references verbatim. Return JSON with keys "englishIntermediate" and "translatedText".',
        `Translate from "${dto.sourceLanguage}" via English pivot to "${dto.targetLanguage}":\n${dto.text}`,
      );
      providerStatus = run.providerStatus;
      if (run.content) {
        try {
          const parsed = JSON.parse(run.content.replace(/^```json\s*|\s*```$/g, ''));
          englishIntermediate = parsed.englishIntermediate || englishIntermediate;
          translatedText = parsed.translatedText || run.content;
        } catch {
          translatedText = run.content;
        }
      } else {
        uncertaintyFlag = true;
        translatedText = `[TRANSLATION_PROVIDER_UNCONFIGURED: Configure Groq, Gemini, OpenAI, or Anthropic in Master Admin -> API Keys & Integrations. Original (${dto.sourceLanguage}): ${dto.text}]`;
      }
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
