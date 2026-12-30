# JusticeLine Africa — Deployment Guide

> **HOLD:** No production deployment has been executed. Deploy only after explicit owner approval.

See `docs/PRODUCTION_DEPLOYMENT_GUIDE.md`, `infrastructure/docker/Dockerfile.{api,web,worker}`, `infrastructure/production/docker-compose.prod.yml`, `infrastructure/production/nginx.conf`, and `infrastructure/production/.env.production.example`.

Key mandatory production rules:
- Set `NODE_ENV=production`, `ALLOW_DEV_SEED=false`, `REDIS_OPTIONAL_IN_DEV=false`.
- Generate brand-new 64-char cryptographic keys; never reuse local dev keys or test accounts.
- Enable TLS 1.2/1.3 HTTPS and enforce TOTP MFA for Global Super Admin and Safeguarding Officers.
