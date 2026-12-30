# JusticeLine Africa — Environment Configuration

- Template: `.env.example` (local dev) and `infrastructure/production/.env.production.example` (production).
- Runtime validation: `packages/config/src/index.ts` fails fast on missing required secrets (`DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `FILE_ENCRYPTION_KEY`, `SIGNED_URL_SECRET`) and never logs secret values.
- Manual API Key Management: Master Admin (`GLOBAL_SUPER_ADMIN` / `TECHNICAL_ADMIN`) can configure Groq, Twilio, S3 Storage, Translation/Speech, SMTP Email, and SMS Gateway directly in `/dashboard` → **API Keys & Integrations** (stored AES-256-GCM encrypted in PostgreSQL, applied live without restart).
