# JusticeLine Africa — Database Design

**Engine:** PostgreSQL 16 (with `pgvector` support in Docker/Production)  
**ORM:** Prisma (`database/prisma/schema.prisma`)  
**Total Tables:** 56 normalized relational tables

## Domain Groups

1. **Multi-Country Administrative Hierarchy**: `countries`, `administrative_level_types`, `administrative_divisions`, `territory_assignments`
2. **Identity, RBAC & Security**: `users`, `user_profiles`, `roles`, `permissions`, `role_permissions`, `user_role_assignments`, `password_reset_tokens`, `audit_logs`
3. **Public Institutions & Legal Source Registry**: `institutions`, `legal_sources`, `legal_source_versions`, `legal_source_sections`, `legal_source_reviews`, `legal_source_amendments`, `court_cases`, `court_case_citations`, `legal_source_case_links`, `legal_research_sessions`
4. **Citizen Cases, Evidence & Continuity**: `client_cases`, `case_participants`, `case_events`, `case_summaries`, `case_documents`, `case_consents`, `case_access_logs`, `case_recovery_challenges`, `traffic_incidents`, `safeguarding_records`, `support_tickets`
5. **Lawyer Network, Referrals & Quality**: `lawyers`, `lawyer_qualifications`, `lawyer_licences`, `lawyer_verifications`, `lawyer_specialisations`, `lawyer_languages`, `lawyer_availability`, `lawyer_service_types`, `lawyer_referrals`, `referral_responses`, `lawyer_reviews`, `lawyer_complaints`, `complaint_reviews`
6. **Communications, AI & Operations**: `messages`, `message_attachments`, `ai_conversations`, `ai_messages`, `call_sessions`, `call_events`, `translation_records`, `notifications`, `system_settings`, `provider_integrations`

All tables enforce foreign keys, unique constraints, query indexes, and explicit status fields.
