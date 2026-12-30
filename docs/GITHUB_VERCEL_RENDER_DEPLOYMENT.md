# JusticeLine Africa — GitHub + Render + Vercel Deployment Guide

> **IMPORTANT:** This guide is for when YOU have finished local testing and are ready to deploy. Nothing has been uploaded or deployed automatically.

## Architecture Overview

| Layer | Hosting Provider | Source Folder | URL Example |
|---|---|---|---|
| **Frontend (Next.js 15 + PWA)** | **Vercel** | `apps/web` | `https://justiceline-africa.vercel.app` |
| **Backend API (NestJS 11 + Swagger)** | **Render** | Repo root (`render.yaml`) | `https://justiceline-api.onrender.com/api/v1` |
| **Database (PostgreSQL 16)** | **Render Managed PostgreSQL** | `justiceline-db` (`render.yaml`) | Auto-injected via `DATABASE_URL` |
| **External APIs (AI, Voice, SMS, USSD, S3)** | **Master Admin Panel** | Configured inside `/dashboard` | Encrypted in PostgreSQL |

---

## Step 1: Verify No Secrets Are Staged, Then Push to GitHub

Open PowerShell in `C:\Users\HP\Videos\Africa_Justiceline`:

```powershell
Set-Location "C:\Users\HP\Videos\Africa_Justiceline"

# 1. Confirm .env, .local-pg, storage/local-vault, and backups are IGNORED by Git
git status

# 2. Stage and commit your clean project
git add .
git commit -m "JusticeLine Africa: verified Nigerian statutes, penalties, offline voice/USSD, UNICEF readiness, Render + Vercel config"

# 3. Create a private/public repository on https://github.com/new (e.g., justiceline-africa)
# 4. Link and push your branch
git remote add origin https://github.com/<YOUR_GITHUB_USERNAME>/justiceline-africa.git
git branch -M main
git push -u origin main
```

> **Security Check:** `.gitignore` already blocks `.env`, `.local-pg/`, `storage/local-vault/`, and `backups/`. Never force-add `.env` to GitHub.

---

## Step 2: Deploy Backend API + PostgreSQL on Render

1. Go to [https://dashboard.render.com](https://dashboard.render.com) and click **New → Blueprint**.
2. Connect your GitHub repository (`justiceline-africa`).
3. Render automatically reads `render.yaml` and creates:
   - **`justiceline-db`** (PostgreSQL database)
   - **`justiceline-api`** (NestJS API running on `0.0.0.0:$PORT`)
4. Click **Apply** and wait for the build (`npm run build:render`) and startup (`npm run start:render`) to complete.
5. Verify your live Render API:
   - Health Check: `https://<your-render-service>.onrender.com/api/v1/health`
   - Swagger Docs: `https://<your-render-service>.onrender.com/api/docs`

### Initial Production Bootstrap (Roles, Countries & 14 Official Nigerian Statutes)

In the **Render Shell** for `justiceline-api` (or via a one-time `ALLOW_DEV_SEED=true` + strong `DEV_ADMIN_PASSWORD`, then immediately turn `ALLOW_DEV_SEED=false` and change passwords):

```bash
# 1. Push schema (already runs on start:render)
npm run db:push

# 2. Seed roles, permissions, Nigeria/Ghana hierarchy & initial admin
ALLOW_DEV_SEED=true DEV_ADMIN_PASSWORD="<STRONG_UNIQUE_PROD_PASSWORD>" npm run db:seed

# 3. Ingest & dual-approve all 14 official Nigerian Federal & State Statutes + Penalties
API_URL="https://<your-render-service>.onrender.com" DEV_ADMIN_PASSWORD="<STRONG_UNIQUE_PROD_PASSWORD>" npm run db:ingest:ng
```

> Immediately rotate the Global Super Admin password, enable **TOTP MFA**, and set `ALLOW_DEV_SEED=false` in Render Environment Variables.

---

## Step 3: Deploy Frontend (Next.js) on Vercel

1. Go to [https://vercel.com/new](https://vercel.com/new) and import your GitHub repository (`justiceline-africa`).
2. **CRITICAL SETTING — Root Directory:**
   - Click **Edit** next to **Root Directory** and select **`apps/web`**.
   - Vercel automatically reads `apps/web/vercel.json`.
3. **Environment Variables (in Vercel Project Settings):**
   - `NEXT_PUBLIC_API_URL` = `https://<your-render-service>.onrender.com/api/v1`
4. Click **Deploy**.
5. Once Vercel gives you your live URL (e.g., `https://justiceline-africa.vercel.app`), go back to **Render → `justiceline-api` → Environment** and update:
   - `WEB_URL` = `https://justiceline-africa.vercel.app`
   - `CORS_ORIGINS` = `https://justiceline-africa.vercel.app`
   - `API_URL` = `https://<your-render-service>.onrender.com`
6. Save in Render (auto-redeploys cleanly).

---

## Step 4: Configure Live AI, Voice, USSD/SMS & S3 Storage in Master Admin

Sign in as **Global Super Administrator** at `https://<your-vercel-domain>/dashboard` → **Master Admin Settings & APIs**:
- **AI Failover:** Add Groq and/or Google Gemini / OpenAI / Anthropic API keys (encrypted at rest).
- **Offline Phone & USSD:** Add any 1 active provider (**Voicebip**, **Africa's Talking**, **9bits Technologies**, **Infobip**, **Vonage**, or **Twilio**) and point its webhook to:
  - Voice: `https://<your-render-service>.onrender.com/api/v1/voice/webhook/<provider>`
  - USSD: `https://<your-render-service>.onrender.com/api/v1/ussd/webhook`
  - SMS: `https://<your-render-service>.onrender.com/api/v1/sms/webhook`
- **File Storage (Recommended for Production):** Because Render's local disk is ephemeral on free/starter tiers, configure an S3-compatible bucket (Cloudflare R2, AWS S3, or Backblaze B2) via `OBJECT_STORAGE_MODE=s3` in Render environment variables so uploaded evidence and encrypted call records persist permanently.
