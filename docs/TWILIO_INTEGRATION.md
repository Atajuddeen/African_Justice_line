# JusticeLine Africa — Twilio Programmable Voice Integration

## Architecture

`Caller → Twilio → HTTPS Webhook (/api/v1/voice/twilio/webhook) → X-Twilio-Signature HMAC-SHA1 Verification → Isolated Call Session (call_sessions) → Language Processing → Groq + Verified Legal Retrieval → Response`

## Implemented Controls

- **Webhook Signature Validation**: Strict HMAC-SHA1 verification using `TWILIO_AUTH_TOKEN` and timing-safe comparison.
- **Session Isolation**: Every call gets a unique `twilioCallSid`, unique `internalSessionId`, isolated `contextSnapshot`, and automatic `expiresAt` expiry (swept by `apps/worker`).
- **Concurrency Cap**: Enforces `MAX_CONCURRENT_CALLS = 25` with HTTP 503 back-pressure (never claims unlimited concurrent calls).
- **Zero Default Recording**: `recordingEnabled` is `false` by default; recording requires explicit disclosure and consent.
- **Local Call Simulator**: `/api/v1/voice/simulate/*` lets developers test isolated call sessions locally without Twilio credentials, explicitly labelled `SIMULATED LOCAL CALL — NOT A REAL TELECOM CALL`.
- **Nigeria & Emergency Disclosures**:
  - Twilio is NOT an emergency response service.
  - Do not promise `+234` Twilio numbers or two-way Nigerian SMS without confirming current Twilio inventory and NCC regulations.
