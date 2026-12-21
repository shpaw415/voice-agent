# Voice Agent

A real-time voice agent for the open-bot dashboard, separate from Phone Agent. Open
**Dashboards → Voice Agent** and choose a provider, model, voice and compatible conversation language. xAI and Automatic language are the defaults.
See [the configuration guide](CONFIG.md) for account requirements, protocol references,
the exact limits of each provider, and offline vs. live verification.

- **Web mode** (only mode): Dashboards → Voice Agent → press the button. Continuous
  conversation with server-side turn detection — just talk.
- **Hands-free** keeps listening until you stop it. Reconnect stays on the same provider; the private relay requires permission to send a saved excerpt before it can resume.
- **Providers**: xAI Grok Voice, OpenAI Realtime, Gemini Live, Nova Sonic on Bedrock,
  Hume EVI 3 (experimental), self-hosted Moshi, ElevenLabs Agents, Deepgram Voice Agent and Ultravox.
- **Language**: the agent auto-detects the caller's language and answers in it; the page
  UI follows the browser language (en/fr/es/de).
- **Plugin-first actions**: delegation discovers enabled plugins before acting and uses
  one that covers the request. If none does, it uses an appropriate safe fallback;
  no plugin is named or assumed. Both the voice session and worker carry the routing policy,
  even when an older custom voice prompt is saved. Reconnect after upgrading.
- **Conversation context**: each new voice connection loads the current user's enabled
  plugins (ID, name and short description) into the voice session. No static plugin
  list, settings, credentials or user records are included. A failed inventory lookup
  does not block the call; the delegate discovers integrations when needed.

## Files

- `server/server.ts` — Bun page server: single-page UI, `POST api/session` (xAI mint or
  relay reservation), `POST api/relay`, call log (`api/calls`, `api/calls/end`), `api/status`,
  `healthz`. Persists to `~/.open-bot/pages-data/voice-agent/`.
- `status/status.ts` — `ob-plugin-voice-agent-status`: prints the configuration state as
  JSON (never a key value).

## Privacy

For xAI, the browser connects directly using an ephemeral token. Other providers use
a private authenticated dashboard relay; permanent keys and signed connection URLs
stay server-side. Audio is not persisted. Saved transcript text and related thread
references stay on the desktop unless sent as context during a new voice session.

## Status

`beta-27` — compatible conversation language selection. Protocol fixtures are not evidence of cloud availability or real microphone performance.
