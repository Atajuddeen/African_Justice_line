# JusticeLine Africa

**Legal Assistance · Citizen Rights Awareness · Verified Legal Research · Qualified Lawyer Referrals**

JusticeLine Africa is a local-first, production-ready modular monolith built initially for **Nigeria** and architected for controlled expansion across **Africa**.

> **Status:** Local Development & Testing Stage. **Not deployed to production hosting.**

---

## Architecture Overview

- **Backend API (`apps/api`)**: NestJS + TypeScript + REST API + OpenAPI/Swagger (`/api/docs`)
- **Frontend (`apps/web`)**: Next.js (App Router) + React + TypeScript + Tailwind CSS
- **Background Worker (`apps/worker`)**: BullMQ + Redis (with explicit local dev fallback mode when Redis is offline)
- **Database (`database/`)**: PostgreSQL + Prisma ORM (56 normalized relational tables)
- **AI Provider**: Groq API adapter with verified-source grounding and explicit unconfigured disclosure
- **Telephone**: Twilio Programmable Voice webhook + `X-Twilio-Signature` validation + isolated call sessions + Local Call Simulator
- **Encrypted File Storage**: AES-256-GCM local vault (development) / private S3-compatible storage (production) with 5-minute HMAC expiring download links

---

## Quick Local Startup (Windows PowerShell 5.1)

> Note: On Windows systems where PowerShell ExecutionPolicy blocks `npm.ps1`, use `npm.cmd` and `npx.cmd`.

```powershell
Set-Location "c:\Users\HP\Downloads\www\justiceline-africa"

# 1. Install dependencies
npm.cmd install

# 2. Start PostgreSQL (Option A: Docker Desktop, OR Option B: Lightweight Local PostgreSQL)
# Option A (Docker Desktop running):
docker compose up -d
# Option B (Lightweight local PostgreSQL without Docker VM overhead):
npm.cmd run db:local:start

# 3. Generate Prisma client, push schema, and seed development accounts & test data
npm.cmd run db:generate
npm.cmd run db:push
npm.cmd run db:seed

# 4. Build shared packages and start API, Worker, and Web
npm.cmd run build:packages
npm.cmd run dev
```

## Local URLs

- **Web Application**: `http://localhost:3000`
- **Backend API**: `http://localhost:4000/api/v1`
- **Health Check**: `http://localhost:4000/api/v1/health`
- **Swagger / OpenAPI Docs**: `http://localhost:4000/api/docs`

---

## Documentation Index

See [`docs/`](./docs/) for full documentation including:
- [Local Development Guide](./docs/LOCAL_DEVELOPMENT.md)
- [Local Testing Guide](./docs/LOCAL_TESTING.md)
- [Development Test Accounts](./docs/DEVELOPMENT_ACCOUNTS.md)
- [Test Results](./docs/TEST_RESULTS.md)
- [Role & Permission Matrix](./docs/ROLE_PERMISSION_MATRIX.md)
- [Hosting Requirements & Deployment Guide](./docs/PRODUCTION_DEPLOYMENT_GUIDE.md)
