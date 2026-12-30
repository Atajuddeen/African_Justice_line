import * as path from 'path';
import * as dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

export interface AppConfig {
  nodeEnv: 'development' | 'staging' | 'production' | 'test';
  appName: string;
  webPort: number;
  apiPort: number;
  webUrl: string;
  apiUrl: string;
  corsOrigins: string[];
  databaseUrl: string;
  redisUrl: string;
  redisOptionalInDev: boolean;
  jwtSecret: string;
  jwtExpiresIn: string;
  jwtRefreshSecret: string;
  jwtRefreshExpiresIn: string;
  fileEncryptionKey: string;
  signedUrlSecret: string;
  groq: {
    apiKey: string | null;
    model: string;
    timeoutMs: number;
    configured: boolean;
  };
  twilio: {
    accountSid: string | null;
    authToken: string | null;
    phoneNumber: string | null;
    webhookBaseUrl: string | null;
    configured: boolean;
  };
  storage: {
    mode: 'local' | 's3';
    localDir: string;
    endpoint: string | null;
    bucket: string;
    accessKey: string | null;
    secretKey: string | null;
  };
}

function requireEnv(name: string, minLength = 1): string {
  const value = process.env[name]?.trim();
  if (!value || value.length < minLength) {
    throw new Error(
      `[JusticeLine Config Error] Missing or invalid required environment variable "${name}" (minimum length ${minLength}). Check your .env file against .env.example.`,
    );
  }
  return value;
}

function optionalEnv(name: string): string | null {
  const value = process.env[name]?.trim();
  return value && value.length > 0 ? value : null;
}

export function loadAppConfig(): AppConfig {
  const nodeEnvRaw = (process.env.NODE_ENV || 'development').toLowerCase();
  const nodeEnv: AppConfig['nodeEnv'] =
    nodeEnvRaw === 'production' || nodeEnvRaw === 'staging' || nodeEnvRaw === 'test'
      ? nodeEnvRaw
      : 'development';

  const databaseUrl = requireEnv('DATABASE_URL', 10);
  const jwtSecret = requireEnv('JWT_SECRET', 32);
  const jwtRefreshSecret = requireEnv('JWT_REFRESH_SECRET', 32);
  const fileEncryptionKey = requireEnv('FILE_ENCRYPTION_KEY', 64);
  const signedUrlSecret = requireEnv('SIGNED_URL_SECRET', 16);

  const groqApiKey = optionalEnv('GROQ_API_KEY');
  const twilioSid = optionalEnv('TWILIO_ACCOUNT_SID');
  const twilioToken = optionalEnv('TWILIO_AUTH_TOKEN');
  const twilioPhone = optionalEnv('TWILIO_PHONE_NUMBER');

  return {
    nodeEnv,
    appName: process.env.APP_NAME?.trim() || 'JusticeLine Africa',
    webPort: Number(process.env.WEB_PORT || 3000),
    apiPort: Number(process.env.API_PORT || 4000),
    webUrl: process.env.WEB_URL?.trim() || 'http://localhost:3000',
    apiUrl: process.env.API_URL?.trim() || 'http://localhost:4000',
    corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    databaseUrl,
    redisUrl: process.env.REDIS_URL?.trim() || 'redis://localhost:6379',
    redisOptionalInDev:
      nodeEnv !== 'production' && (process.env.REDIS_OPTIONAL_IN_DEV ?? 'true') === 'true',
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '8h',
    jwtRefreshSecret,
    jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN?.trim() || '7d',
    fileEncryptionKey,
    signedUrlSecret,
    groq: {
      apiKey: groqApiKey,
      model: process.env.GROQ_MODEL?.trim() || 'llama-3.3-70b-versatile',
      timeoutMs: Number(process.env.GROQ_TIMEOUT_MS || 20000),
      configured: Boolean(groqApiKey),
    },
    twilio: {
      accountSid: twilioSid,
      authToken: twilioToken,
      phoneNumber: twilioPhone,
      webhookBaseUrl: optionalEnv('TWILIO_WEBHOOK_BASE_URL'),
      configured: Boolean(twilioSid && twilioToken && twilioPhone),
    },
    storage: {
      mode: process.env.OBJECT_STORAGE_MODE === 's3' ? 's3' : 'local',
      localDir: path.resolve(
        process.cwd(),
        process.env.OBJECT_STORAGE_LOCAL_DIR || './storage/local-vault',
      ),
      endpoint: optionalEnv('OBJECT_STORAGE_ENDPOINT'),
      bucket: process.env.OBJECT_STORAGE_BUCKET?.trim() || 'justiceline-private',
      accessKey: optionalEnv('OBJECT_STORAGE_ACCESS_KEY'),
      secretKey: optionalEnv('OBJECT_STORAGE_SECRET_KEY'),
    },
  };
}

export function getSafeConfigSummary(cfg: AppConfig): Record<string, unknown> {
  return {
    nodeEnv: cfg.nodeEnv,
    appName: cfg.appName,
    apiPort: cfg.apiPort,
    webUrl: cfg.webUrl,
    apiUrl: cfg.apiUrl,
    storageMode: cfg.storage.mode,
    providers: {
      groq: cfg.groq.configured ? 'configured' : 'unconfigured',
      twilio: cfg.twilio.configured ? 'configured' : 'unconfigured',
      objectStorage:
        cfg.storage.mode === 's3' && cfg.storage.accessKey ? 'configured' : 'local-encrypted-vault',
    },
  };
}
