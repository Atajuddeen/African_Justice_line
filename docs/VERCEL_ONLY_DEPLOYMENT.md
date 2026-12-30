# JusticeLine Africa — 100% Vercel-Only Deployment Guide (Zero Render Needed)

Both the **Next.js Frontend (`apps/web`)** and the **NestJS Backend API (`apps/api`)** are pre-configured as two linked Vercel projects connected to **Neon Postgres (Free Tier)** inside Vercel Storage.

## Pre-Configured Vercel Projects (Already Created on Your Account)
1. **Frontend:** `justiceline-africa` (`Root Directory: apps/web`)
   - `NEXT_PUBLIC_API_URL` = `https://justiceline-africa-api.vercel.app/api/v1`
2. **Backend API:** `justiceline-africa-api` (`Root Directory: apps/api`)
   - All security secrets (`JWT_SECRET`, `JWT_REFRESH_SECRET`, `FILE_ENCRYPTION_KEY`, `SIGNED_URL_SECRET`) and CORS (`ALLOW_VERCEL_PREVIEWS=true`) are already configured.

---

## Exact 3 Clicks to Go Fully Live

### Step 1: Connect GitHub Inside Vercel (Once for Both Projects)
1. Open **Vercel Account Settings → Login Connections** (https://vercel.com/account/login-connections) and click **Connect GitHub**.
2. Open **`justiceline-africa`** → **Settings → Git** → Connect **`Atajuddeen/African_Justice_line`** (Root Directory is already `apps/web`).
3. Open **`justiceline-africa-api`** → **Settings → Git** → Connect **`Atajuddeen/African_Justice_line`** (Root Directory is already `apps/api`).

### Step 2: Add Free Neon Postgres Database (Inside Vercel — No Render Needed)
1. Open **`justiceline-africa-api`** in Vercel → click the **Storage** tab → **Create Database** → choose **Neon Postgres** (Free Tier) → click **Create & Connect** to **`justiceline-africa-api`**.
2. Vercel automatically injects `DATABASE_URL` into **`justiceline-africa-api`**.
3. Click **Deployments → Redeploy** on `justiceline-africa-api` so it picks up `DATABASE_URL`.

### Step 3: Push Schema, Seed Roles & Ingest All 14 Official Nigerian Statutes
Copy your Neon `DATABASE_URL` from Vercel (`justiceline-africa-api → Settings → Environment Variables`) and run these 3 commands once from PowerShell on your computer:

```powershell
Set-Location "C:\Users\HP\Videos\Africa_Justiceline"
$env:DATABASE_URL = "<PASTE_YOUR_NEON_DATABASE_URL_HERE>"
$env:ALLOW_DEV_SEED = "true"
$env:DEV_ADMIN_PASSWORD = "<CHOOSE_A_STRONG_PROD_PASSWORD>"
$env:API_URL = "https://justiceline-africa-api.vercel.app"

# 1. Push all 62 PostgreSQL tables to Neon Postgres
& "C:\Program Files\nodejs\npm.cmd" run db:push

# 2. Seed roles, permissions, Nigeria & Ghana hierarchy, and initial admin
& "C:\Program Files\nodejs\npm.cmd" run db:seed

# 3. Import & Dual-Approve all 14 Official Nigerian Federal & State Statutes + Penalties
& "C:\Program Files\nodejs\npm.cmd" run db:ingest:ng
```

### Step 4: Verify Live Online!
- **Live Website:** `https://justiceline-africa.vercel.app`
- **Live API Health:** `https://justiceline-africa-api.vercel.app/api/v1/health`
- **Live Swagger Docs:** `https://justiceline-africa-api.vercel.app/api/docs`
- Sign in as Global Super Admin → **Master Admin Settings & APIs** to add your live Groq/Gemini AI keys and Voicebip / Africa's Talking / Twilio keys anytime.
