import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertSeedAllowed, DEMO_ACTIVITIES } from '../scripts/seed.js';

const VALID_ENV = Object.freeze({ NODE_ENV: 'development', ALLOW_SEED: '1', SEED_PASSWORD: 'correct-horse-9' });

test('seed guard passes with a valid development env', () => {
  assert.doesNotThrow(() => assertSeedAllowed(VALID_ENV));
});

test('seed guard refuses when SEED_PASSWORD is unset', () => {
  assert.throws(() => assertSeedAllowed({ ...VALID_ENV, SEED_PASSWORD: undefined }), /SEED_PASSWORD is required/);
});

test('seed guard refuses a SEED_PASSWORD shorter than 12 characters', () => {
  assert.throws(() => assertSeedAllowed({ ...VALID_ENV, SEED_PASSWORD: 'short-pw1' }), /at least 12 characters/);
});

test('seed guard refuses when NODE_ENV is production', () => {
  assert.throws(() => assertSeedAllowed({ ...VALID_ENV, NODE_ENV: 'production' }), /^Error: refusing to seed production$/);
});

test('seed guard refuses when ALLOW_SEED is missing', () => {
  assert.throws(() => assertSeedAllowed({ ...VALID_ENV, ALLOW_SEED: undefined }), /ALLOW_SEED=1/);
});

test('demo activities cover Quiz, Coding C, Coding C++, SQL and Assignment with unique titles', () => {
  const kinds = DEMO_ACTIVITIES.map((a) => (a.type === 'Coding' ? `Coding ${a.subject}` : a.type));
  assert.deepEqual(kinds, ['Quiz', 'Coding C Programming', 'Coding C++ Programming', 'SQL', 'Assignment']);
  assert.equal(new Set(DEMO_ACTIVITIES.map((a) => a.title)).size, DEMO_ACTIVITIES.length);
  for (const a of DEMO_ACTIVITIES.filter((x) => x.type === 'Coding')) assert.ok(a.testCases.length > 0);
  assert.ok(DEMO_ACTIVITIES.find((a) => a.type === 'SQL').sqlSpec);
});
