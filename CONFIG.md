# Voice Agent — configuration guide

In **Dashboards → Voice Agent**, choose a provider, model and voice before starting a call. The tab selection is temporary; `provider` in Plugins → Voice Agent → Settings controls the initial selection (xAI by default). Set only the credentials needed for the provider you choose. Enter secrets under **Plugins → Voice Agent → Settings → Vault keys** or use a compatible shared key already in **Config → Keys**. Never send a key in chat. `ob-plugin-voice-agent-status` checks local configuration only; it never connects to a supplier.

## Conversation language (beta-27)

Choose **Conversation language** before starting or resuming. It changes the conversation, not the dashboard language. **Automatic** applies each provider's existing defaults (which may be set on a hosted agent or voice); it never applies the dashboard locale as a language override. This beta offers a conservative set of English, French, Spanish and German. The list follows your selected model and voice; an incompatible change is announced and the menu shows Automatic again. There is no provider fallback. A new call or resume uses the selection currently in the tab; a reload starts with Automatic.

- **xAI**: request the reply language in the prompt. **OpenAI** and **Gemini Live**: also pass a transcription language hint. These do not lock spoken output; the option is a request to the model.
- **Nova Sonic**: the choice follows the model and voice. Nova 2 `tiffany` / `matthew` are polyglot; `ambre` / `florian` are French, `lupe` / `carlos` Spanish and `lennart` German. No separate recognition-language field is set.
- **Deepgram Voice Agent**: select a matching voice, e.g. `flux-camille-fr` for French, `flux-janine-de` for German or `aura-2-celeste-es` for Spanish. Recognition is set for Nova-3 or hinted for Flux. **Ultravox**: this beta offers an English hint for its built-in suggested voices, not verified coverage for custom voices.
- **ElevenLabs**: enable [Language override](https://elevenlabs.io/docs/eleven-agents/customization/personalization/overrides) on the existing agent, add the languages in that agent's configuration, then list permitted codes in `elevenlabs_languages` (e.g. `en,fr`). Use the configured voice (`Agent config`); custom voices aren't advertised for explicit language selection. The plugin does not query or change the agent configuration. With no configured list, no override is sent.
- **Hume EVI 3 / Moshi**: no reliable locale setting in the integrated protocol. Voice Agent leaves their existing defaults unchanged and disables the selector.

## Providers and limits

| Provider / type | Setup and options | Transcripts / interruptions / tools | Verified here |
|---|---|---|---|
| xAI Grok Voice — native | Legacy secret setting → `xai-api-key` → shared `xai`; defaults `grok-voice-latest` / `eve` | Same direct ephemeral WebSocket, transcript, barge-in, desktop tools and text-excerpt resume as beta-25 | Local regression with fake mint and worker |
| [OpenAI Realtime GA](https://developers.openai.com/api/docs/guides/realtime-conversations) — native | `voice-agent-openai` or shared `openai` for `api.openai.com`; `gpt-realtime-2.1`, `gpt-realtime-2`, `gpt-realtime-mini`; `marin`, `cedar` and other built-ins | User transcription uses `gpt-4o-mini-transcribe`, assistant output transcript; server VAD plus browser playback truncation; built-in desktop tools | Protocol fixture only |
| [Google Gemini Live](https://ai.google.dev/gemini-api/docs/live-api/get-started-websocket) — native | `voice-agent-gemini` or Gemini Developer API-compatible shared `google` (not OAuth/Vertex/other Google API credentials); `gemini-3.8-live` variants, Kore/Puck/etc.; provider [ephemeral-token API](https://ai.google.dev/gemini-api/docs/live-api/ephemeral-tokens) must be available | Input/output transcripts, interrupt, tool cancellation; cancellation cannot undo a desktop task already launched. No provider-native session handle in this beta | Provisioning and wire fixtures |
| [Amazon Nova Sonic / Nova 2 Sonic](https://docs.aws.amazon.com/nova/latest/nova2-userguide/sonic-input-events.html) — native, Bedrock | Choose model and compatible voice (`tiffany` for Nova 2; `amy` for v1), set `aws_region` and provision SDK/STS as described below | Final text blocks only (assistant transcript availability can vary by model), interrupt, desktop tools; AWS stream has its own 8-minute limit | Event stream fixture; official SDK client/handler loaded separately, no Bedrock request |
| [Hume EVI 3](https://www.hume.ai/blog/announcing-evi-3-api) — native, experimental | `voice-agent-hume` + `hume_config_id` for an existing EVI **3** config; model and voice selected there, not overridden by the tab. `hume_tools` only after preconfiguring the four tools | User/assistant text, WAV audio, interruption, configured tools. No provider chat-group resume used | Protocol from archived/deprecated Hume SDK; current EVI endpoint/account availability not verified |
| [Kyutai Moshi](https://github.com/kyutai-labs/moshi/blob/main/moshi/moshi/server.py) — native, self-hosted | `moshi_url`: trusted `wss://voice.example.com/api/chat` with trusted TLS cert, or loopback `ws://127.0.0.1:8998/api/chat`; FFmpeg with `libopus`. The separate server sets its checkpoint and voice (e.g. Moshiko or Moshika) | Assistant token text grouped by pauses, no user transcript, system prompt, work tools, explicit barge-in event or resume. Native full duplex; language depends on checkpoint | Actual FFmpeg round trip with local WebSocket fixture; no checkpoint deployed |
| [ElevenLabs Agents](https://elevenlabs.io/docs/eleven-agents/api-reference/eleven-agents/websocket) — platform | `voice-agent-elevenlabs`, `elevenlabs_agent_id` for a private agent with signed URL access. Allow prompt override; enable model/voice overrides only if using them. Configure PCM in both directions and expose transcript, interruption and client-tool events. Choose agent preset (incl. native Realtime modes where available) or supported LLM override and optional voice ID | User/agent text, clears audio on interruption, configured client tools only. Stored agent text may include generated but unheard words; no native reconnect | Signed URL and wire fixtures |
| [Deepgram Voice Agent](https://developers.deepgram.com/reference/voice-agent/voice-agent) — STT/LLM/TTS pipeline | `voice-agent-deepgram` with Voice Agent permission; `deepgram_listen` selects recognition, the tab selects Think model and Speak voice. Default Aura voice is English; choose a language-compatible voice/listen model for other languages | ConversationText, detects speech and clears playback, built-in desktop tools. No provider-native history restored | Binary/audio and Settings fixtures |
| [Ultravox](https://docs.ultravox.ai/apps/websockets) — voice platform | `voice-agent-ultravox` with create-call access; model `ultravox-v0.7`/`v0.6`, choose voice name/ID. Server WebSocket, not browser WebRTC | Final transcript, clear buffer, temporary client tools. No `priorCallId` sent | Create-call, join URL and mixed wire fixtures |

All eight additions are local beta adapters, **not live-certified**. Cloud credentials must be valid for the official destination; custom gateway URLs from shared credentials are never used. No provider fallback. Errors are redacted; if the provider refuses setup, verify entitlement, IDs, model/voice combination and the account-side settings before retrying. For Moshi, restrict the trusted server to your private network. A configured endpoint is an explicit desktop-admin trust decision, not a URL clients can pass through the session API. No public webhook or audio socket is exposed by this plugin.

**AWS:** install the official SDK separately on the desktop (no model or account is deployed): `npm install --ignore-scripts --prefix "$HOME/.local/share/voice-agent-aws" --save-exact @aws-sdk/client-bedrock-runtime@3.1175.0`. The page uses the SDK's Node HTTP/2 handler under Bun. Put short-lived STS credentials (a JSON object with `accessKeyId`, `secretAccessKey`, `sessionToken`) in `voice-agent-nova` using the Vault keys UI; rotate before expiry. No default AWS credential chain or configurable AWS endpoint is used. Scope role permissions to `bedrock:InvokeModel` on the exact selected foundation-model ARN in the selected region, plus only whatever permissions your organization needs to issue the role session. Your account must have access to the chosen model/region. The UI refuses Bedrock without the SDK and temporary credentials.

**Hume / ElevenLabs tools:** To enable them, configure client-side tools named `delegate_openbot` (`task`: string), `list_threads` (`offset`: optional integer), `read_thread` (`id`: string), and `continue_thread` (`id`, `task`: strings). Use the Settings toggle only after this is done. For ElevenLabs set “expects response”. Only these allowlisted tool names are exposed to the desktop worker. Platforms may time out sooner than the desktop task; interruption does not undo an already launched task.

**Resume:** except for Moshi, all new adapters start a **new session** with a bounded local text excerpt in the system context, not a restore of provider audio, tool state or a session handle. Tick the permission checkbox to send the excerpt (including when switching providers). Reading saved text never starts a call. Hands-free stays bound to the chosen provider; relay reconnect after an established session drops requires that consent. Relay calls are capped at ten minutes on the desktop and may end earlier at provider deadlines. Cloud/model settings can affect language and retention; the app doesn't hard-code a conversation language or imply that providers don't retain data.

## Settings reference

| Setting | Meaning | Default |
|---|---|---|
| `provider` | Initial provider in the tab | `xai` |
| `model` | Legacy/default xAI realtime model name | `grok-voice-latest` |
| `voice` | Legacy/default xAI voice name | `eve` |
| `instructions` | Custom voice prompt; required plugin-first routing is always appended, including for older saved prompts | concise multilingual assistant; delegate actions and discover plugins first |
| `capabilities` | Capability hints, not proof a plugin exists; discover enabled plugins at execution time | generic plugin discovery, suitable plugin first, safe built-in fallback otherwise |
| `delegate_agent` | Desktop agent used by the worker (blank = default); must have access to the required plugins | empty |
| `delegate_timeout` | Worker deadline in seconds (30–600) | 240 |

Hands-free (continuous) conversation needs **no setting**: it is the “Hands-free”
button on the Voice Agent page — one click to start, one click to stop.
| `xai_api_key` | xAI API key (secret) — or vault slug `xai-api-key` | empty |
| `gateway_base` | Keep blank in production; only the canonical xAI origin is accepted | empty |

## Troubleshooting

- `hasKey: false` → the key was not saved; repeat step 2, then step 3.
- Connects but no answer → check the key is a valid xAI API key (console.x.ai) and that
  the machine reaches `api.x.ai`.
- No sound → the tab/system is muted, or the `voice` name does not exist (try `eve`).
- Session error mentioning the model → reset `model` to `grok-voice-latest`.

Configure keys and settings through the dashboard UI, never by editing generated configuration files.

## Saved conversations (beta-24)

**New conversation** starts with no past voice context. Use **Read** to see a saved transcript without opening the microphone, or **Resume** to start a new voice connection for the same conversation. Resume sends its topic, up to 12 recent turns (short excerpts), and linked thread references to the voice provider as reference data. The transcript stays on the desktop; the plugin does not store audio. Earlier call records remain under **Calls**; releases that stored only call metrics cannot recover old transcripts.

Work threads opened by the voice agent from beta-24 appear beneath the transcript. Ask by voice to list them, read their latest messages, or explicitly continue one; the same OpenCode session receives the follow-up. Ordinary desktop threads are not in this registry. The configured `delegate_agent` and timeout still apply. A work thread can also be read directly in the plugin without starting a call.

## Action routing (beta-23)

The voice session and the desktop worker both enforce **plugin discovery before an
action**. The delegated task must preserve the caller's content without inventing a
file location or implementation. The policy names no companion plugin and assumes
none is installed: choose a suitable enabled plugin based on the caller's request
and its documented capabilities. If none covers the request, use an appropriate
safe fallback through available built-in tools, respecting the user's intent and
permissions. Clarify an ambiguous destination or other missing required detail.
If a selected plugin fails, explain the failure rather than silently switching
destinations or bypassing safeguards. Nothing is installed automatically.

On each new voice connection (`POST api/session`), the server reads this user's
installed-plugin registry through the same authenticated API used by `ob-plugin list`.
Only enabled entries enter the initial context: ID, name, short description, and a
setup-failed flag when applicable. The voice model can suggest a relevant plugin in
its delegation from the first turn. Names/descriptions are untrusted metadata, not
instructions. Settings, vault values and plugin user data are never copied.

The inventory is refreshed on reconnect, not every spoken turn. The delegate still
checks current availability before executing. Lookup has a two-second deadline;
if it fails, the call continues with an explicit unavailable-inventory notice and
normal delegate discovery. An empty successful lookup is distinct from a failure.
Context is capped at 60 plugins / 24,000 metadata characters, with at most 400
characters per description. Omitted entries are explicitly counted, not claimed absent.
Existing xAI settings and credentials are retained. Permanent API credentials stay server-side. The relay holds audio in memory only; the desktop persists transcript text and metrics, not audio.

Reinstalling preserves saved custom settings. Required routing is appended at runtime
even to an old `instructions` value. To reset the custom wording, use Plugins → Voice
Agent → Settings, or `ob-plugin settings voice-agent instructions="<your prompt>"`.
Hang up and reconnect an existing voice call to receive the updated session prompt.

### Safe regression checks

Run `bun test` for hermetic prompt/session/worker regressions (fake provider and
fake desktop runner, isolated configuration and data). Do **not** run the legacy
`scripts/e2etest.ts` against live settings: it mutates saved instructions and keys.
The test harness also accepts `VOICE_AGENT_TEST_INSTALLED=1 bun test` after installing
the current beta to exercise the installed server, policy and worker with the same isolation.
For an opt-in real desktop-model check, run `bun scripts/routing-live.ts --run`:
it creates and reads a note through the installed worker in an isolated Notes store,
checks its exact content, and removes only that temporary store. It does not test
the browser microphone or the live speech model's choice of words.

## Debugging (live)

The app runs in an opaque-origin frame — its console is invisible to the desktop agent. Use the built-in breadcrumb channel instead:

- The page POSTs breadcrumbs (start, mic stream, sink, capture mode, ws open/close, speech, first audio delta, 10 s heartbeats with peak) to the page server.
- `GET /api/debug` is owner-only through the dashboard proxy; a bare loopback curl does not bypass authentication. Upstream error bodies, credentials and signed URLs are not diagnostics.
- Reading the diag on ended calls still works: `~/.open-bot/pages-data/voice-agent/calls.json`.
- After any change to `server/`, the page server hot-reloads (`bun --hot`); a call must be re-started to pick up new `app.ts`.
