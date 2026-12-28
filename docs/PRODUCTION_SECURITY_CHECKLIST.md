# JusticeLine Africa — Production Security Checklist

- [ ] `NODE_ENV=production`, `ALLOW_DEV_SEED=false`, `REDIS_OPTIONAL_IN_DEV=false`
- [ ] All cryptographic secrets freshly generated (`>= 64` chars) and never reused from development
- [ ] Zero development test accounts present in production database
- [ ] TLS 1.2/1.3 HTTPS enforced via Nginx with HSTS enabled
- [ ] PostgreSQL and Redis bound strictly to private Docker network / `127.0.0.1` (never exposed publicly)
- [ ] Global Super Admin and all privileged administrators have TOTP MFA enabled
- [ ] Private S3-compatible bucket blocks all public access; AES-256-GCM encryption active
- [ ] Twilio webhook URL uses HTTPS and validates `X-Twilio-Signature`
- [ ] Call recording disabled by default
- [ ] Automated daily encrypted backups and verified restore procedure in place
- [ ] `npm audit` dependency check reviewed before release
