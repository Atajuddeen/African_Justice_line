# JusticeLine Africa — Rollback & Recovery Procedures

1. **Before every production deployment**, take a verified `pg_dump` backup (`scripts/backup-db.mjs`).
2. **Application Rollback**: Keep the previous Docker image tag; revert `docker-compose.prod.yml` to the prior tag and run `docker compose up -d`.
3. **Database Rollback**: Stop API & Worker (`docker compose stop api worker`), restore the pre-release SQL snapshot via `scripts/restore-db.mjs`, verify row counts and `/api/v1/health`, then restart services.
4. **Incident Response**: Immediately rotate compromised JWT/encryption keys, inspect `audit_logs` and `case_access_logs`, revoke affected user sessions, and document root cause.
