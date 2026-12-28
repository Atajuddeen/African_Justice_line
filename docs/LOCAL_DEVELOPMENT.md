# JusticeLine Africa — Local Development Guide (Windows PowerShell 5.1)

## 1. Prerequisites

- Node.js LTS (installed: `v26.13.1`)
- npm (`npm.cmd` / `npx.cmd` in Windows PowerShell 5.1)
- PostgreSQL via **either** Docker Desktop (`docker compose up -d`) **or** lightweight local PostgreSQL (`npm.cmd run db:local:start`)

## 2. Step-by-Step Local Startup

Open PowerShell in `c:\Users\HP\Downloads\www\justiceline-africa`:

```powershell
Set-Location "c:\Users\HP\Downloads\www\justiceline-africa"

# 1. Install workspace dependencies
npm.cmd install

# 2. Start PostgreSQL (choose ONE):
# Option A — Lightweight local PostgreSQL (recommended on 4 GB RAM machines):
npm.cmd run db:local:start
# Option B — Docker Desktop (requires Docker daemon running):
docker compose up -d
```

In a second PowerShell window:

```powershell
Set-Location "c:\Users\HP\Downloads\www\justiceline-africa"

# 3. Generate Prisma Client, apply schema, and seed development data
npm.cmd run db:generate
npm.cmd run db:push
npm.cmd run db:seed

# 4. Build shared packages
npm.cmd run build:packages

# 5. Start all services (API + Worker + Web)
npm.cmd run dev
```

## 3. Individual Service Commands

- Backend API only: `npm.cmd run dev:api`
- Frontend Web only: `npm.cmd run dev:web`
- Background Worker only: `npm.cmd run dev:worker`
- Safe Dev DB Reset (requires explicit confirmation flag): `node scripts/reset-dev-db.mjs --confirm-dev-reset`
- Stop Docker services: `docker compose down`
- View Docker logs: `docker compose logs -f`

## 4. Local URLs

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:4000/api/v1`
- Health Check: `http://localhost:4000/api/v1/health`
- Swagger API Docs: `http://localhost:4000/api/docs`
