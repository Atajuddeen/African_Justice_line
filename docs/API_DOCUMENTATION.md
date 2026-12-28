# JusticeLine Africa — API Documentation

Interactive OpenAPI / Swagger documentation is served automatically at:

`http://localhost:4000/api/docs`

## Endpoint Groups (`/api/v1`)

- **Health**: `GET /health`
- **Authentication**: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/mfa/setup`, `POST /auth/mfa/enable`, `POST /auth/password-reset/request`, `POST /auth/password-reset/confirm`
- **Territory & Hierarchy**: `GET/POST /territory/countries`, `PATCH /territory/countries/:id/status`, `GET /territory/countries/:countryId/divisions`, `POST/PATCH /territory/divisions`, `POST /territory/assignments`, `GET /territory/roles`
- **Legal Sources & Court Decisions**: `GET /legal-sources/search`, `GET /legal-sources/institutions`, `POST /legal-sources`, `POST /legal-sources/:id/reviews`, `POST /legal-sources/:id/versions`, `GET/POST /legal-sources/court-cases`
- **AI & Legal Research**: `GET /ai/status`, `POST /ai/assist`, `POST /ai/rights-powers`, `POST /ai/translate`, `GET/POST /ai/research-sessions`
- **Cases, Evidence & Messaging**: `GET/POST /cases`, `GET /cases/:id`, `PATCH /cases/:id/status`, `POST /cases/:id/consents`, `POST /cases/:id/documents`, `GET /cases/:id/documents/:docId/link`, `GET /cases/:id/documents/:docId/download`, `POST /cases/:id/messages`, `POST /cases/:id/escalate`, `POST /cases/recovery`
- **Lawyers, Referrals & Complaints**: `GET /lawyers`, `POST /lawyers/apply`, `POST /lawyers/:id/verify`, `GET /lawyers/match/:caseId`, `POST /lawyers/referrals`, `GET /lawyers/referrals/mine`, `POST /lawyers/referrals/:id/respond`, `POST /lawyers/:id/reviews`, `POST /lawyers/:id/complaints`, `POST /lawyers/complaints/:complaintId/review`
- **Telephone & Twilio Voice**: `GET /voice/status`, `POST /voice/twilio/webhook`, `POST /voice/simulate/start`, `POST /voice/simulate/:sessionId/turn`, `POST /voice/simulate/:sessionId/end`, `GET /voice/sessions`
- **Dashboards & Audit**: `GET /dashboards/global`, `GET /dashboards/country/:countryId`, `GET /dashboards/territory`, `GET /dashboards/legal-ops`, `GET /dashboards/audit-logs`, `GET /dashboards/notifications`
