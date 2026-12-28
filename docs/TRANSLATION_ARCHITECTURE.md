# JusticeLine Africa — Language & Translation Architecture

## English-Centred Pivot Design

```text
User Language (e.g. Hausa / Yoruba / Igbo / French)
  → English Intermediate (legal retrieval & grounded reasoning)
    → Target Language Response
```

## Safeguards

- **Entity Preservation**: Extracts and preserves dates, monetary amounts, and JusticeLine reference codes (`JL-...`) in `translation_records.preservedEntities`.
- **Disclaimer**: Machine translation is NOT certified legal translation.
- **Provider Honesty**: When no translation/speech provider key is configured, `translation_records` marks `uncertaintyFlag = true`, `humanInterpreterNeeded = true`, and `providerStatus = "UNCONFIGURED"`.
- **Speech/TTS Note**: Do not assume every Nigerian/African language is supported by Groq Whisper/TTS; integrate a separately validated speech provider before production voice launch in local languages.
