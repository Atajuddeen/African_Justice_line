# JusticeLine Africa — Local Testing Guide

## 1. Automated Security, RBAC, Territory & Workflow Suite

With PostgreSQL and the Backend API running locally on `http://localhost:4000`:

```powershell
Set-Location "c:\Users\HP\Downloads\www\justiceline-africa"
npm.cmd run test:security
```

This runs live HTTP assertions against the real NestJS API and PostgreSQL database covering:
- Health & provider status honesty
- Unauthenticated denial (401)
- Global Admin vs Nigeria Admin vs Ghana Admin (Cross-Country 403)
- Katsina State Admin vs Lagos State (Cross-State 403)
- Katsina LGA Admin vs Daura LGA (Cross-LGA 403)
- Anti-privilege-escalation (403)
- Cross-citizen case isolation (403) & unassigned lawyer isolation (403)
- Case reference non-authentication on recovery (403)
- Serious case closure guard without human review (403)
- Legal source 13-stage workflow, Country Admin bypass denial (403), and high-impact dual approval
- Grounded AI assistant unconfigured disclosure
- Consent-gated lawyer referrals + lawyer acceptance granting case access
- Twilio webhook signature rejection + isolated Local Call Simulator sessions with recording OFF by default
- Audit log verification

## 2. Manual UI Testing Walkthrough

1. Open `http://localhost:3000` and verify the live local API status bar shows `OK · PostgreSQL: UP`.
2. Visit `/rights`, `/legal-research`, `/lawyers`, and `/countries` to verify live database rendering.
3. Visit `/login` and use the quick-fill panel to sign in as each role (see `docs/DEVELOPMENT_ACCOUNTS.md`).
4. In `/dashboard`, test Case Creation, Encrypted File Upload + Expiring Download Link, Protected Messaging, AI/Rights-Powers Analyser, Legal Source Review Queue, Division Management, and the Local Call Simulator.
