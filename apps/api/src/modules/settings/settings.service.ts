import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { loadAppConfig } from '@justiceline/config';
import { AuthUserContext } from '@justiceline/contracts';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import { decryptBufferAes256Gcm, encryptBufferAes256Gcm } from '../../common/crypto.util';

export interface ProviderDefinition {
  providerKey: string;
  displayName: string;
  description: string;
  fields: Array<{
    key: string;
    label: string;
    type: 'text' | 'secret' | 'number' | 'boolean' | 'select';
    placeholder?: string;
    options?: string[];
    defaultValue?: string | number | boolean;
  }>;
}

export const PROVIDER_CATALOG: ProviderDefinition[] = [
  {
    providerKey: 'GROQ',
    displayName: 'Groq AI Reasoning API',
    description: 'Primary LLM provider for grounded legal information, rights analysis, and research.',
    fields: [
      { key: 'enabled', label: 'Enable Groq Provider', type: 'boolean', defaultValue: true },
      { key: 'apiKey', label: 'Groq API Key', type: 'secret', placeholder: 'gsk_...' },
      { key: 'model', label: 'Model ID', type: 'text', defaultValue: 'llama-3.3-70b-versatile', placeholder: 'llama-3.3-70b-versatile' },
      { key: 'timeoutMs', label: 'Request Timeout (ms)', type: 'number', defaultValue: 20000 },
      { key: 'temperature', label: 'Temperature (0.0 - 0.5)', type: 'number', defaultValue: 0.1 },
    ],
  },
  {
    providerKey: 'TWILIO_VOICE',
    displayName: 'Twilio Programmable Voice',
    description: 'Telephone intake, webhook signature verification, and isolated voice call sessions.',
    fields: [
      { key: 'enabled', label: 'Enable Twilio Voice', type: 'boolean', defaultValue: false },
      { key: 'accountSid', label: 'Twilio Account SID', type: 'text', placeholder: 'AC...' },
      { key: 'authToken', label: 'Twilio Auth Token', type: 'secret', placeholder: 'Your Auth Token' },
      { key: 'phoneNumber', label: 'Twilio Phone Number', type: 'text', placeholder: '+1... or verified number' },
      { key: 'webhookBaseUrl', label: 'Public HTTPS Webhook URL', type: 'text', placeholder: 'https://api.yourdomain.org/api/v1/voice/twilio/webhook' },
      { key: 'maxConcurrentCalls', label: 'Max Concurrent Calls', type: 'number', defaultValue: 25 },
      { key: 'recordingDefault', label: 'Default Call Recording (Keep OFF)', type: 'boolean', defaultValue: false },
    ],
  },
  {
    providerKey: 'OBJECT_STORAGE',
    displayName: 'Private S3 / Object Storage',
    description: 'Encrypted evidence and case document storage (Local Vault in dev, S3/R2/MinIO in prod).',
    fields: [
      { key: 'mode', label: 'Storage Mode', type: 'select', options: ['local', 's3'], defaultValue: 'local' },
      { key: 'endpoint', label: 'S3 Endpoint URL', type: 'text', placeholder: 'https://s3.amazonaws.com or http://localhost:9000' },
      { key: 'region', label: 'Region', type: 'text', defaultValue: 'us-east-1' },
      { key: 'bucket', label: 'Private Bucket Name', type: 'text', defaultValue: 'justiceline-private' },
      { key: 'accessKey', label: 'Access Key ID', type: 'secret', placeholder: 'AKIA...' },
      { key: 'secretKey', label: 'Secret Access Key', type: 'secret', placeholder: 'Secret key' },
    ],
  },
  {
    providerKey: 'TRANSLATION',
    displayName: 'Translation & Speech (STT / TTS)',
    description: 'English-centred legal translation and validated local-language speech provider.',
    fields: [
      { key: 'enabled', label: 'Enable External Translation/Speech', type: 'boolean', defaultValue: false },
      { key: 'providerName', label: 'Provider Name', type: 'text', placeholder: 'e.g. Google Cloud Translate / Azure Speech / Deepgram' },
      { key: 'endpoint', label: 'API Endpoint URL', type: 'text', placeholder: 'https://...' },
      { key: 'apiKey', label: 'Provider API Key', type: 'secret', placeholder: 'API key' },
      { key: 'pivotLanguage', label: 'Pivot Language', type: 'text', defaultValue: 'en' },
      { key: 'supportedLanguages', label: 'Supported Languages (comma-separated)', type: 'text', defaultValue: 'en,ha,yo,ig,fr,pcm' },
    ],
  },
  {
    providerKey: 'EMAIL_SMTP',
    displayName: 'Email / SMTP Notification Service',
    description: 'Transactional notifications (strictly privacy-safe — never includes confidential legal details).',
    fields: [
      { key: 'enabled', label: 'Enable SMTP Email', type: 'boolean', defaultValue: false },
      { key: 'host', label: 'SMTP Host', type: 'text', placeholder: 'smtp.mailprovider.com' },
      { key: 'port', label: 'SMTP Port', type: 'number', defaultValue: 587 },
      { key: 'username', label: 'SMTP Username', type: 'text', placeholder: 'noreply@justiceline.africa' },
      { key: 'password', label: 'SMTP Password / API Key', type: 'secret', placeholder: 'SMTP password' },
      { key: 'fromAddress', label: 'From Address', type: 'text', placeholder: 'JusticeLine Africa <noreply@justiceline.africa>' },
    ],
  },
  {
    providerKey: 'SMS_GATEWAY',
    displayName: 'SMS Gateway (Local / Regional)',
    description: 'Verified regional SMS provider for safe case alerts and OTP recovery.',
    fields: [
      { key: 'enabled', label: 'Enable SMS Gateway', type: 'boolean', defaultValue: false },
      { key: 'providerName', label: 'SMS Provider', type: 'text', placeholder: 'e.g. Termii / AfricaTalking / Twilio' },
      { key: 'endpoint', label: 'API Endpoint', type: 'text', placeholder: 'https://...' },
      { key: 'senderId', label: 'Registered Sender ID', type: 'text', placeholder: 'JusticeLine' },
      { key: 'apiKey', label: 'SMS API Key', type: 'secret', placeholder: 'API key' },
    ],
  },
];

export const DEFAULT_SYSTEM_SETTINGS: Record<
  string,
  { category: string; label: string; type: 'text' | 'number' | 'boolean'; value: string | number | boolean; description: string }
> = {
  // General & Identity
  'platform.name': { category: 'General & Identity', label: 'Platform Name', type: 'text', value: 'JusticeLine Africa', description: 'Publicly displayed platform name.' },
  'platform.supportEmail': { category: 'General & Identity', label: 'Support Contact Email', type: 'text', value: 'support@justiceline.local', description: 'Displayed on Contact & Support pages.' },
  'platform.defaultLanguage': { category: 'General & Identity', label: 'Default Language Code', type: 'text', value: 'en', description: 'Default UI and legal pivot language.' },
  'platform.publicRegistrationEnabled': { category: 'General & Identity', label: 'Allow Public Registration', type: 'boolean', value: true, description: 'Allow citizens, lawyers, and researchers to self-register.' },
  'platform.maintenanceMode': { category: 'General & Identity', label: 'Maintenance Mode', type: 'boolean', value: false, description: 'Display maintenance banner for non-admin users.' },

  // Security & Compliance
  'security.requireMfaForPrivileged': { category: 'Security & Compliance', label: 'Require MFA for Privileged Admins', type: 'boolean', value: true, description: 'Recommend/enforce TOTP MFA for global, country, state, and review officers.' },
  'security.sessionTimeoutMinutes': { category: 'Security & Compliance', label: 'Session Timeout (Minutes)', type: 'number', value: 480, description: 'JWT session validity duration.' },
  'security.rateLimitPerMinute': { category: 'Security & Compliance', label: 'API Rate Limit (Requests / Min)', type: 'number', value: 120, description: 'Per-IP API rate limit.' },
  'security.maxUploadSizeMb': { category: 'Security & Compliance', label: 'Max Evidence Upload Size (MB)', type: 'number', value: 10, description: 'Maximum size per uploaded evidence file.' },
  'security.downloadLinkExpirySeconds': { category: 'Security & Compliance', label: 'Signed Download Link Expiry (Seconds)', type: 'number', value: 300, description: 'Expiring link duration for encrypted evidence.' },
  'security.auditRetentionDays': { category: 'Security & Compliance', label: 'Audit Log Retention (Days)', type: 'number', value: 1095, description: 'Minimum retention period for immutable audit logs.' },

  // Legal Sources & AI Guardrails
  'legal.dualApprovalHighImpact': { category: 'Legal Sources & AI', label: 'Enforce Dual Approval for High-Impact Sources', type: 'boolean', value: true, description: 'High-impact statutes require two distinct Legal Review Officers.' },
  'legal.reverificationIntervalDays': { category: 'Legal Sources & AI', label: 'Source Re-Verification Cycle (Days)', type: 'number', value: 180, description: 'Schedule periodic review of published laws.' },
  'ai.strictVerifiedSourcesOnly': { category: 'Legal Sources & AI', label: 'Strict Legal Source Grounding', type: 'boolean', value: true, description: 'Disclose limitations whenever no verified official law matches.' },
  'ai.minimisePiiOutbound': { category: 'Legal Sources & AI', label: 'Minimise PII Sent to External AI', type: 'boolean', value: true, description: 'Never transmit full client identities or private documents to external LLMs.' },
  'ai.legalDisclaimerText': { category: 'Legal Sources & AI', label: 'AI Legal Disclaimer', type: 'text', value: 'JusticeLine Africa AI provides legal information only and is NOT a licensed lawyer.', description: 'Shown on every AI legal response.' },

  // Cases, Referrals & Safeguarding
  'cases.referencePrefix': { category: 'Cases & Safeguarding', label: 'Case Reference Prefix', type: 'text', value: 'JL', description: 'Prefix for case references (e.g. JL-NG-2026-000001).' },
  'cases.requireConsentBeforeReferral': { category: 'Cases & Safeguarding', label: 'Require Client Consent Before Referral', type: 'boolean', value: true, description: 'Blocks lawyer referrals without recorded LAWYER_REFERRAL_SHARING consent.' },
  'cases.blockSeriousClosureWithoutHuman': { category: 'Cases & Safeguarding', label: 'Block Serious Case Closure Without Human Review', type: 'boolean', value: true, description: 'Prevents AI or non-officers from closing serious/safeguarding cases.' },
  'cases.autoReportingBlockedByDefault': { category: 'Cases & Safeguarding', label: 'Block Automatic Authority Reporting', type: 'boolean', value: true, description: 'Never automatically report survivor/citizen cases unless legally required.' },
  'lawyers.defaultMaxActiveCases': { category: 'Cases & Safeguarding', label: 'Default Max Active Cases per Lawyer', type: 'number', value: 5, description: 'Default caseload capacity for newly onboarded lawyers.' },

  // Voice & Communications
  'voice.recordingDisabledByDefault': { category: 'Voice & Communications', label: 'Call Recording Disabled by Default', type: 'boolean', value: true, description: 'Never record telephone calls without explicit disclosure and consent.' },
  'voice.maxConcurrentCalls': { category: 'Voice & Communications', label: 'Max Concurrent Voice Calls', type: 'number', value: 25, description: 'Back-pressure limit for concurrent active call sessions.' },
  'voice.sessionExpiryMinutes': { category: 'Voice & Communications', label: 'Call Session Expiry (Minutes)', type: 'number', value: 30, description: 'Automatic expiry timeout for isolated call sessions.' },
};

interface EncryptedFieldPayload {
  __encrypted: true;
  ciphertextHex: string;
  ivHex: string;
  authTagHex: string;
  maskedHint: string;
}

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private encryptSecret(plain: string): EncryptedFieldPayload {
    const cfg = loadAppConfig();
    const { ciphertext, ivHex, authTagHex } = encryptBufferAes256Gcm(
      Buffer.from(plain, 'utf8'),
      cfg.fileEncryptionKey,
    );
    const tail = plain.length > 4 ? plain.slice(-4) : '••••';
    const head = plain.length > 8 ? plain.slice(0, 4) : '';
    return {
      __encrypted: true,
      ciphertextHex: ciphertext.toString('hex'),
      ivHex,
      authTagHex,
      maskedHint: `${head}••••••••${tail}`,
    };
  }

  private decryptSecret(payload: EncryptedFieldPayload): string {
    const cfg = loadAppConfig();
    const buf = decryptBufferAes256Gcm(
      Buffer.from(payload.ciphertextHex, 'hex'),
      cfg.fileEncryptionKey,
      payload.ivHex,
      payload.authTagHex,
    );
    return buf.toString('utf8');
  }

  private isEncryptedPayload(val: unknown): val is EncryptedFieldPayload {
    return (
      typeof val === 'object' &&
      val !== null &&
      (val as Record<string, unknown>).__encrypted === true &&
      typeof (val as Record<string, unknown>).ciphertextHex === 'string'
    );
  }

  /**
   * Internal server-only method for services (AI, Voice, Storage) to read decrypted runtime config.
   * NEVER exposed directly to any controller.
   */
  async getDecryptedProviderConfig(providerKey: string): Promise<Record<string, any> | null> {
    const row = await this.prisma.providerIntegration.findUnique({ where: { providerKey } });
    if (!row || !row.configSummary || typeof row.configSummary !== 'object') return null;

    const raw = row.configSummary as Record<string, unknown>;
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(raw)) {
      if (this.isEncryptedPayload(v)) {
        try {
          out[k] = this.decryptSecret(v);
        } catch {
          out[k] = null;
        }
      } else {
        out[k] = v;
      }
    }
    return out;
  }

  /**
   * Returns provider catalog + saved values with ALL secrets strictly masked.
   */
  async listProvidersForAdmin() {
    const savedRows = await this.prisma.providerIntegration.findMany();
    const savedMap = new Map(savedRows.map((r) => [r.providerKey, r]));

    return PROVIDER_CATALOG.map((def) => {
      const row = savedMap.get(def.providerKey);
      const raw = (row?.configSummary && typeof row.configSummary === 'object'
        ? row.configSummary
        : {}) as Record<string, unknown>;

      const values: Record<string, any> = {};
      const secretStatus: Record<string, { configured: boolean; maskedHint: string | null }> = {};

      for (const f of def.fields) {
        const stored = raw[f.key];
        if (f.type === 'secret') {
          if (this.isEncryptedPayload(stored)) {
            secretStatus[f.key] = { configured: true, maskedHint: stored.maskedHint };
          } else {
            secretStatus[f.key] = { configured: false, maskedHint: null };
          }
          values[f.key] = ''; // Never send secret back to client
        } else {
          values[f.key] = stored !== undefined ? stored : (f.defaultValue ?? '');
        }
      }

      return {
        ...def,
        status: row?.status || 'UNCONFIGURED',
        lastCheckedAt: row?.lastCheckedAt ?? null,
        updatedAt: row?.updatedAt ?? null,
        values,
        secretStatus,
      };
    });
  }

  async updateProviderConfig(
    user: AuthUserContext,
    providerKey: string,
    incoming: Record<string, any>,
  ) {
    const def = PROVIDER_CATALOG.find((p) => p.providerKey === providerKey);
    if (!def) throw new NotFoundException(`Unknown providerKey: ${providerKey}`);

    const existing = await this.prisma.providerIntegration.findUnique({ where: { providerKey } });
    const prevRaw = (existing?.configSummary && typeof existing.configSummary === 'object'
      ? existing.configSummary
      : {}) as Record<string, unknown>;

    const nextStored: Record<string, unknown> = { ...prevRaw };
    let hasAnySecretConfigured = false;
    const updatedKeys: string[] = [];

    for (const f of def.fields) {
      const val = incoming[f.key];
      if (f.type === 'secret') {
        if (val === '__CLEAR__') {
          delete nextStored[f.key];
          updatedKeys.push(`${f.key} (cleared)`);
        } else if (typeof val === 'string' && val.trim().length > 0) {
          nextStored[f.key] = this.encryptSecret(val.trim());
          hasAnySecretConfigured = true;
          updatedKeys.push(`${f.key} (encrypted)`);
        } else if (this.isEncryptedPayload(prevRaw[f.key])) {
          hasAnySecretConfigured = true;
        }
      } else if (val !== undefined) {
        if (f.type === 'number') {
          nextStored[f.key] = Number(val);
        } else if (f.type === 'boolean') {
          nextStored[f.key] = Boolean(val);
        } else {
          nextStored[f.key] = String(val).trim();
        }
        updatedKeys.push(f.key);
      }
    }

    const enabled = nextStored.enabled !== false;
    let status = 'UNCONFIGURED';
    if (providerKey === 'OBJECT_STORAGE' && nextStored.mode === 'local') {
      status = 'TEST_MODE';
    } else if (enabled && hasAnySecretConfigured) {
      status = 'CONFIGURED';
    } else if (!enabled) {
      status = 'UNCONFIGURED';
    }

    await this.prisma.providerIntegration.upsert({
      where: { providerKey },
      update: {
        displayName: def.displayName,
        status,
        configSummary: nextStored as any,
        lastCheckedAt: new Date(),
      },
      create: {
        providerKey,
        displayName: def.displayName,
        status,
        configSummary: nextStored as any,
        lastCheckedAt: new Date(),
      },
    });

    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      action: 'MASTER_ADMIN_PROVIDER_UPDATED',
      resourceType: 'PROVIDER_INTEGRATION',
      resourceId: providerKey,
      metadata: { status, updatedFields: updatedKeys }, // NEVER log secret values
    });

    const all = await this.listProvidersForAdmin();
    return all.find((p) => p.providerKey === providerKey);
  }

  async testProviderConnection(user: AuthUserContext, providerKey: string) {
    const decrypted = await this.getDecryptedProviderConfig(providerKey);
    const cfg = loadAppConfig();
    let ok = false;
    let message = '';

    if (providerKey === 'GROQ') {
      const apiKey = decrypted?.apiKey || cfg.groq.apiKey;
      if (!apiKey) {
        message = 'Groq API key is not configured yet.';
      } else {
        try {
          const res = await fetch('https://api.groq.com/openai/v1/models', {
            headers: { Authorization: `Bearer ${apiKey}` },
          });
          ok = res.ok;
          message = res.ok
            ? 'Groq API connection verified successfully (HTTP 200).'
            : `Groq API responded with HTTP ${res.status}. Check your API key.`;
        } catch (err: any) {
          message = `Network error contacting Groq API: ${err?.message || 'failed'}`;
        }
      }
    } else if (providerKey === 'TWILIO_VOICE') {
      const sid = decrypted?.accountSid || cfg.twilio.accountSid;
      const token = decrypted?.authToken || cfg.twilio.authToken;
      if (!sid || !token) {
        message = 'Twilio Account SID and Auth Token are required for live verification. Local Call Simulator remains active.';
      } else {
        try {
          const basic = Buffer.from(`${sid}:${token}`).toString('base64');
          const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}.json`, {
            headers: { Authorization: `Basic ${basic}` },
          });
          ok = res.ok;
          message = res.ok
            ? 'Twilio Account credentials verified successfully.'
            : `Twilio API responded with HTTP ${res.status}. Verify SID & Auth Token.`;
        } catch (err: any) {
          message = `Network error contacting Twilio: ${err?.message || 'failed'}`;
        }
      }
    } else if (providerKey === 'OBJECT_STORAGE') {
      const mode = decrypted?.mode || cfg.storage.mode;
      ok = mode === 'local' || Boolean(decrypted?.endpoint && decrypted?.accessKey && decrypted?.secretKey);
      message =
        mode === 'local'
          ? 'Local AES-256-GCM encrypted vault is active and ready.'
          : ok
            ? 'S3-compatible credentials are stored (encrypted). Ready for S3 operations.'
            : 'S3 mode selected but endpoint/accessKey/secretKey are incomplete.';
    } else {
      ok = Boolean(decrypted && Object.values(decrypted).some((v) => typeof v === 'string' && v.length > 0));
      message = ok
        ? `${providerKey} configuration is saved (encrypted at rest).`
        : `${providerKey} has no credentials saved yet.`;
    }

    await this.prisma.providerIntegration.updateMany({
      where: { providerKey },
      data: { lastCheckedAt: new Date(), ...(ok ? { status: 'CONFIGURED' } : {}) },
    });

    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      action: 'MASTER_ADMIN_PROVIDER_TESTED',
      resourceType: 'PROVIDER_INTEGRATION',
      resourceId: providerKey,
      metadata: { ok, message },
    });

    return { providerKey, ok, message, checkedAt: new Date().toISOString() };
  }

  async listSystemSettings() {
    const dbRows = await this.prisma.systemSetting.findMany({ where: { scope: 'GLOBAL' } });
    const dbMap = new Map(dbRows.map((r) => [r.key, r]));

    return Object.entries(DEFAULT_SYSTEM_SETTINGS).map(([key, meta]) => {
      const existing = dbMap.get(key);
      const savedVal =
        existing && typeof existing.valueJson === 'object' && existing.valueJson !== null && 'value' in (existing.valueJson as any)
          ? (existing.valueJson as any).value
          : meta.value;
      return {
        key,
        category: meta.category,
        label: meta.label,
        type: meta.type,
        description: meta.description,
        value: savedVal,
        updatedAt: existing?.updatedAt ?? null,
      };
    });
  }

  async updateSystemSettings(user: AuthUserContext, updates: Record<string, string | number | boolean>) {
    if (!updates || typeof updates !== 'object') {
      throw new BadRequestException('Settings payload must be a key-value object.');
    }

    const changedKeys: string[] = [];
    for (const [key, rawValue] of Object.entries(updates)) {
      const def = DEFAULT_SYSTEM_SETTINGS[key];
      if (!def) continue;

      let coerced: string | number | boolean = rawValue;
      if (def.type === 'boolean') coerced = Boolean(rawValue);
      else if (def.type === 'number') coerced = Number(rawValue);
      else coerced = String(rawValue);

      await this.prisma.systemSetting.upsert({
        where: { key },
        update: { valueJson: { value: coerced }, updatedById: user.userId },
        create: { key, valueJson: { value: coerced }, scope: 'GLOBAL', updatedById: user.userId },
      });
      changedKeys.push(key);
    }

    await this.audit.log({
      actorId: user.userId,
      actorRoles: user.roles,
      action: 'MASTER_ADMIN_SETTINGS_UPDATED',
      resourceType: 'SYSTEM_SETTING',
      metadata: { changedKeys },
    });

    return this.listSystemSettings();
  }
}
