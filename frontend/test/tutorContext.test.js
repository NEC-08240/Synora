import { test } from 'node:test';
import assert from 'node:assert/strict';
import { editorContext } from '../src/tutorContext.js';

test('editorContext carries code and the last error, within the relay limit', () => {
  assert.equal(editorContext({ language: 'c', source: '   ' }), '');
  const ctx = editorContext({ language: 'c', source: 'a'.repeat(9000), result: { stderr: 'boom'.repeat(900) } });
  assert.ok(ctx.length <= 4000);
  assert.match(ctx, /^Language: c[\s\S]*Last run error:\nboom/);
});
