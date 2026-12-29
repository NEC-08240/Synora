# AI Tutor Session Protocol (Gemini Multimodal Live relay)

Module 1, Interactive Learning & Conversational AI. Implemented in `backend/src/ai/`.

## Why a relay

The Gemini Live API is a WebSocket authenticated with an API key. The key must never reach the
browser, so the browser talks to a Synora WebSocket and the Synora backend holds the only upstream
connection. The backend also enforces who may talk to the tutor (Students only) and never stores
what is said (locked decision: AI transcripts are not persisted, only an `AIQuery` event, one per user turn the relay forwards to Gemini).

```
Browser ──(1) POST /api/v1/ai/sessions (cookie)──▶ Express
Browser ◀─(2) { sessionId, wsPath, available } ───┘
Browser ──(3) WS /api/v1/ai/ws?session=… (cookie)─▶ relay ──(4) wss://generativelanguage… ?key=GEMINI_API_KEY──▶ Gemini Live
Browser ◀─(5) { text delta } … { turn_complete } ──┘  ◀── serverContent ────────────────────────────────────────┘
```

## 1. Create a session

`POST /api/v1/ai/sessions` (Student; Faculty to preview a lesson they teach). Body `{ lessonId? }`.
If a `lessonId` is given it must be a Published lesson in a subject allocated to the student's
batch (else `404`); its title, topic and objectives are folded into the system instruction so the
tutor knows what the student is reading. The instruction (`buildSystemInstruction` in `backend/src/ai/sessions.js`) puts firm rules first: stay on the current lesson and the course (C, C++, databases and SQL), answer off-topic or rule-bending requests with one sentence and a question back to the lesson, never give complete solutions to graded work, keep spoken answers short.

Response `201`:

```json
{ "sessionId": "uuid", "wsPath": "/api/v1/ai/ws?session=uuid", "expiresAt": "…", "available": true,
  "context": { "lessonId": 3, "lessonTitle": "Pointers" } }
```

Sessions are in-memory, expire after 5 minutes if unused, and are **single-use**: the first upgrade
consumes them. `available: false` means `GEMINI_API_KEY` is not configured on the server; the UI
shows the tutor as unavailable instead of opening a socket.

## 2. WebSocket handshake

`GET /api/v1/ai/ws?session=<id>` with the normal `synora_token` cookie. The upgrade is refused with
`401` (no/invalid cookie, non-student) or `403` (unknown, expired, reused or foreign session,
disallowed `Origin`) or `429` (the student already has 2 live relay sockets). The 429 check runs
before the session is consumed, so a refused attempt leaves the session usable once a socket closes.

## 3. Frames (JSON text)

| Direction | Frame | Meaning |
|---|---|---|
| client → relay | `{ "type": "user_text", "text": "…", "context": "…" }` | One typed turn, text ≤ 4000 chars. Optional `context` (≤ 4000 chars): the editor code and last run error; sent only with typed turns, not voice. |
| client → relay | `{ "type": "audio", "data": "<base64>" }` | Mic chunk: 16 kHz, 16-bit little-endian PCM, mono. Decoded size even and ≤ 8192 bytes (256 ms); the browser sends 40 ms per frame. |
| client → relay | `{ "type": "audio_end" }` | The student switched the mic off. |
| relay → client | `{ "type": "ready" }` | Gemini accepted the setup; the client may send. |
| relay → client | `{ "type": "text", "delta": "…" }` | Streamed partial model text; append to the current reply. |
| relay → client | `{ "type": "input_text", "delta": "…" }` | Streamed transcript of what the student said; append to the student's current bubble. |
| relay → client | `{ "type": "audio", "data": "<base64>" }` | Reply audio: 24 kHz, 16-bit little-endian PCM, mono. Queue and play in order. |
| relay → client | `{ "type": "interrupted" }` | The student spoke over the reply (barge-in): stop and empty the playback queue. |
| relay → client | `{ "type": "ready" }` | Gemini accepted the setup; the client may send. |
| relay → client | `{ "type": "text", "delta": "…" }` | Streamed partial model text; append to the current reply. |
| relay → client | `{ "type": "turn_complete" }` | The model finished its reply. |
| relay → client | `{ "type": "error", "code", "message" }` | See codes below. Fatal codes are followed by a close. |

Error codes: `ai_unavailable` (no key configured, fatal), `upstream_error` (cannot reach Gemini,
fatal), `upstream_closed` (Gemini closed abnormally, e.g. quota or model name, fatal),
`not_ready` (sent before `ready`, non-fatal), `bad_message` (malformed frame or invalid audio chunk, non-fatal),
`rate_limited` (more than 30 non-audio frames in a minute, non-fatal), `audio_limit` (the session's
300 s of mic audio is used up, sent once, non-fatal: later audio is dropped, text keeps working).

Limits: 32 KB per client frame, 2 live sockets per student, 30 text/control frames per minute per
socket. Valid audio chunks do not count toward the 30/min limit (the mic sends about 10 per second);
they are bounded by the 8 KB chunk size and the 300 s per-session audio cap instead. Invalid audio
frames do count. Frames are relayed to the client in the order Gemini sent them.

AIQuery telemetry: one event per typed turn, and one per spoken turn (on the first audio chunk after
the session starts or after the previous `turn_complete`), never one per audio chunk.

Idle sockets are closed after 10 minutes. Closing the browser socket closes the upstream session.

## 4. Upstream mapping

- Setup frame: `{ setup: { model: "models/<GEMINI_MODEL>", generationConfig: { responseModalities: ["AUDIO"] }, inputAudioTranscription: {}, outputAudioTranscription: {}, systemInstruction } }`.
- User turn: `{ clientContent: { turns: [{ role: "user", parts: [{ text }] }], turnComplete: true } }`.
- Mic chunk: `{ realtimeInput: { audio: { data, mimeType: "audio/pcm;rate=16000" } } }` (data re-encoded by the relay, never the client's string). `audio_end` and the audio cap send `{ realtimeInput: { audioStreamEnd: true } }`. Gemini's automatic voice activity detection decides when a spoken turn ends.
- `serverContent.inputTranscription.text` → `input_text`; `serverContent.modelTurn.parts[].inlineData` with an `audio/pcm` mime → `audio` (other parts dropped); `serverContent.outputTranscription.text` → `text`; `serverContent.interrupted` → `interrupted`; `serverContent.turnComplete` → `turn_complete`.

## Browser voice path

`frontend/public/mic-worklet.js` (AudioWorklet) collects 40 ms mic blocks (echo cancellation, noise
suppression and auto gain on); `frontend/src/voice.js` downsamples them to 16 kHz PCM16 and decodes reply
audio; `TutorPanel.jsx` holds up to 2 s of chunks captured before `ready` and flushes them on `ready`, plays
replies through one `AudioContext` queue scheduled back-to-back with a 120 ms jitter lead on the first chunk
(and after an underrun), and stops playback only on `interrupted` and when the socket closes or fails. The
student's own transcript and non-fatal errors do not stop playback: the transcript arrives asynchronously,
often after the reply has started. Mic errors (blocked, no device, device busy, unplugged) are shown in the
panel, and the tracks are released on every stop or failed start.
Before the first microphone prompt the panel explains that audio goes to Gemini and is not stored.

## Configuration

| Variable | Default | Notes |
|---|---|---|
| `GEMINI_API_KEY` | empty | From Google AI Studio. Empty = tutor reports unavailable. |
| `GEMINI_MODEL` | `gemini-3.1-flash-live-preview` | Any Live-capable model id. |

## Frontend fallback behaviour

When `available` is false, or a fatal error frame arrives, the tutor panel shows the message, keeps
the lesson readable, and offers a Retry. Nothing is queued or stored.

## Verification status

Relay logic is covered by `backend/test/ai.test.js` against a Gemini-shaped fake upstream
(setup handshake, streamed deltas, key never reaching the client, auth/session rejections, audio
forwarding, audio frame validation, the audio cap, input transcript / reply audio / interruption
frames, AIQuery per spoken turn). Frame handling and PCM conversion in the browser are covered by
`frontend/test/voice.test.js`. A real microphone against live Gemini has not been verified yet; do it
in Chrome on the test box before polishing the orb.
