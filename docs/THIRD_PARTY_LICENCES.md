# JusticeLine Africa — Third-Party Dependency & Licence Audit

| Component / Package | Licence | Commercial / OSS Compatibility | Notes |
|---|---|---|---|
| NestJS (`@nestjs/*`) | MIT | Apache-2.0 compatible | Backend REST framework |
| Next.js (`next`) & React (`react`, `react-dom`) | MIT | Apache-2.0 compatible | Frontend framework |
| Tailwind CSS & Lucide React | MIT / ISC | Apache-2.0 compatible | UI styling & icons |
| Prisma ORM (`prisma`, `@prisma/client`) | Apache-2.0 | Apache-2.0 compatible | PostgreSQL ORM |
| PostgreSQL 16 & `pgvector` | PostgreSQL Licence | Apache-2.0 compatible | Relational & vector DB |
| BullMQ & ioredis | MIT | Apache-2.0 compatible | Background job queue |
| Helmet, class-validator, class-transformer | MIT | Apache-2.0 compatible | HTTP security & DTO validation |
| Groq API (External Optional Provider) | Commercial API Terms | External runtime dependency | Model licences (e.g., Llama 3.3 Community Licence) apply to weights/outputs; platform code stays provider-agnostic |
| Twilio Programmable Voice (External Optional Provider) | Commercial API Terms | External runtime dependency | Optional runtime integration; Local Call Simulator runs without Twilio |

All core code dependencies are MIT, ISC, Apache-2.0, or PostgreSQL-licensed — zero GPL/AGPL copyleft conflicts in the core codebase.
