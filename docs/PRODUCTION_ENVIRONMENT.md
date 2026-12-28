# JusticeLine Africa — Production Environment Specification

Use `infrastructure/production/.env.production.example` as the template.

## Mandatory Separation Rules

- **Development**: Local computer, `justiceline_dev` DB, `ALLOW_DEV_SEED=true`, local encrypted vault, test accounts.
- **Staging (Optional)**: Isolated pre-production DB and credentials.
- **Production**: Production VPS/cloud, `justiceline_prod` DB, `ALLOW_DEV_SEED=false`, `REDIS_OPTIONAL_IN_DEV=false`, private S3 storage, fresh cryptographic secrets, real monitoring, zero test accounts.
