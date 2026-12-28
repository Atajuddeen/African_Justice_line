# JusticeLine Africa — Production Deployment Guide

> **HOLD:** Do NOT execute any steps in this guide until local testing is complete and the user has given **explicit approval** to deploy.

## 24-Step Approved Deployment Sequence

1. Inspect hosting specifications and confirm compatibility (`docs/HOSTING_COMPATIBILITY_REPORT.md`).
2. Provision Linux VPS / container host with Docker, Docker Compose, Nginx, and Certbot.
3. Configure DNS `A`/`AAAA` records for web and API domains.
4. Copy `infrastructure/production/.env.production.example` to `.env.production` on the server.
5. Generate fresh production-only secrets (`JWT_SECRET`, `JWT_REFRESH_SECRET`, `FILE_ENCRYPTION_KEY`, `SIGNED_URL_SECRET`, DB & Redis passwords). Ensure `ALLOW_DEV_SEED=false`.
6. Provision the isolated production PostgreSQL database (never copy the development database).
7. Configure automated daily encrypted database backups.
8. Transfer the application repository (excluding `.env`, `.local-pg/`, `storage/local-vault/`, `backups/`).
9. Build and start containers via `docker compose -f infrastructure/production/docker-compose.prod.yml up -d --build`.
10. Run Prisma migrations: `npx prisma migrate deploy --schema=database/prisma/schema.prisma`.
11. Provision the initial Global Super Administrator securely via a one-time CLI prompt (never hardcoded) and enable TOTP MFA immediately.
12. Configure private S3-compatible object storage bucket (no public ACLs).
13. Install `infrastructure/production/nginx.conf`, enable HTTPS via Let's Encrypt Certbot.
14. Configure external provider keys (`GROQ_API_KEY`, `TWILIO_*`) only after privacy & regulatory verification.
15. Verify `/api/v1/health`, authentication, MFA, RBAC, territory boundaries, case uploads, and backup restoration.
