import process from 'node:process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { config } from './config.js';
import { connectWithRetry, closePool } from './db.js';
import { attachAiRelay } from './ai/relay.js';

// A stray rejected promise is one failed operation: log it and keep serving everyone else.
process.on('unhandledRejection', (err) => console.error('unhandledRejection:', err?.message ?? String(err)));
// After an uncaught exception the process state is unknown: exit so the supervisor restarts it.
process.on('uncaughtException', (err) => {
  console.error('uncaughtException:', err?.message ?? String(err));
  process.exit(1);
});

const dist = fileURLToPath(new URL('../../frontend/dist', import.meta.url));
const app = createApp({ webRoot: existsSync(`${dist}/index.html`) ? dist : undefined });
await connectWithRetry(); // gives up, and exits, if the database stays unreachable
const server = app.listen(config.port, () => console.log(`Synora API listening on http://localhost:${config.port}`));
attachAiRelay(server);
if (!config.ai.apiKey) console.warn('GEMINI_API_KEY not set: AI tutor will report itself unavailable');

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, async () => {
    // Let in-flight requests finish, but never hang on an open WebSocket.
    await Promise.race([new Promise((done) => server.close(done)), new Promise((done) => setTimeout(done, 10000))]);
    await closePool();
    process.exit(0);
  });
}
