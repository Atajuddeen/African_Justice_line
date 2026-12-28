# JusticeLine Africa — Known Issues & Local Constraints

**Last Updated:** 2026-12-26 (Phase 0 Audit)

---

## 1. Local Machine Constraints (Observed During Audit)

1. **Low Available Disk Space (`C:` has 2.53 GB free):**
   - Installing large packages or pulling Docker images (`pgvector`, `redis`, `minio`) may fail if free space drops below ~1 GB.
   - **Mitigation:** Keep dependencies lean, use npm workspace hoisting, and use lightweight local runners when Docker Desktop is stopped.
2. **Low Physical RAM (3.42 GB total / 0.34 GB free at audit):**
   - Running Docker Desktop WSL2 + Next.js dev server + NestJS + PostgreSQL simultaneously may cause swapping.
   - **Mitigation:** Use lightweight local PostgreSQL (`embedded-postgres`) or start services selectively (`dev:api`, `dev:web`, `dev:worker`), and build production bundles for Next.js when testing locally if memory is tight.
3. **PowerShell ExecutionPolicy blocks `npm.ps1`:**
   - Running `npm` directly in Windows PowerShell 5.1 fails with `PSSecurityException`.
   - **Mitigation:** Use `npm.cmd` / `npx.cmd` in all Windows PowerShell commands, or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
4. **Docker Desktop Daemon Not Running:**
   - `docker info` cannot connect to `dockerDesktopLinuxEngine`.
   - **Mitigation:** `docker-compose.yml` is provided and ready once Docker Desktop is started; native local PostgreSQL runner is also provided.

---

## 2. External Provider Credentials Awaiting Configuration

The following external integrations are implemented with clean provider interfaces and explicit status reporting, awaiting user-supplied credentials when ready:

- `GROQ_API_KEY` — Required for live Groq LLM legal reasoning.
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` — Required for live Twilio Programmable Voice calls.
- `OBJECT_STORAGE_*` — Optional S3/MinIO credentials (local AES-256-GCM encrypted disk storage is active by default in development).
