# JusticeLine Africa — Open-Source Commitment

- **Licence:** Apache License 2.0 (`LICENSE`) applied to the JusticeLine Africa platform codebase.
- **Governance Files Included:** `LICENSE`, `README.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `docs/OPEN_SOURCE_STRATEGY.md`, `docs/THIRD_PARTY_LICENCES.md`.
- **Clean Separation of Public Code and Private Data:** `.gitignore` strictly excludes `.env`, local databases, encrypted evidence vaults, and backups. All external provider keys are runtime-configured, enabling any African legal-aid or child-protection organisation to self-host JusticeLine Africa independently.
- **Dependency Audit:** All core dependencies use permissive Apache-2.0, MIT, ISC, or PostgreSQL licences.
