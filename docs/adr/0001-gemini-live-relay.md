# ADR 0001: Gemini Live relay for the AI tutor

## Context

Module 1 (Interactive Learning and Conversational AI) needs a conversational tutor for C, C++ and SQL. The handoff document names the Gemini Multimodal Live API as the third-party service (`docs/archive/CLAUDE_HANDOFF.md`). No custom model training is in scope (same document). The browser must not hold provider credentials, and the tutor must only see what the server chooses to send.

## Decision

- The browser never calls Gemini directly. It opens a WebSocket to the backend (`/api/v1/ai/ws`), which authenticates the student cookie and then bridges to the Gemini Live endpoint with `GEMINI_API_KEY` held on the server (`backend/src/ai/relay.js`).
- Sessions are created by `POST /api/v1/ai/sessions`. The server builds the system instruction (student name, lesson title and objectives) and stores it under a single-use, 5-minute session id (`backend/src/ai/sessions.js`). The client never supplies the instruction.
- Limits enforced by the relay: 2 live sockets per student, 30 messages per minute per connection, 4000-character user text, 16 KB frame size, 10-minute idle close.
- Only the fact that a query happened is stored (`AIQuery` event, no content). Transcripts are not persisted (database decision 10).
- The model id is read from `GEMINI_MODEL` (`backend/src/config.js`), defaulting to `gemini-3.1-flash-live-preview`. The Live API model id is a preview release that can be retired or renamed (rationale from the project team; the code comment only says the model is configurable). Changing the model is an environment change, not a code change.
- Text output uses the AUDIO modality with output transcription, because the relay comment notes current Live models reject TEXT-only setups (`relay.js`, close 1007).
- No alternative tutor provider is planned. The relay is written for the Gemini wire protocol and is not an abstraction layer over providers.

## Consequences

- Positive: credentials stay on the server; students cannot inject a system prompt; quota use per student is bounded.
- Negative: the tutor is unavailable without `GEMINI_API_KEY`, and it depends on a preview API whose behaviour can change. Model changes need a live check, because the unit tests use fakes.
- Negative: switching to another provider later means rewriting `relay.js` and the setup message, not just a config value.
- Session and rate state is in memory, so a second backend instance would need shared storage.

## Status

Accepted. Live verification against Google needs a real `GEMINI_API_KEY` and is not part of the automated tests.
