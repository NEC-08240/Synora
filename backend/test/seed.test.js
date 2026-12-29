import { test } from 'node:test';
import assert from 'node:assert/strict';
import { after } from 'node:test';
import { assertSeedAllowed, DEMO_ACTIVITIES, DEMO_BATCHES, DEMO_STUDENTS, syncCourseContent } from '../scripts/seed.js';
import { resultsMatch } from '../src/assessment/graders/sql.js';
import { closePool, query, queryOne } from '../src/db.js';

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
  assert.deepEqual(kinds, ['Quiz', 'Coding C Programming', 'Coding C++ Programming', 'SQL', 'Assignment', 'Coding C Programming', 'Coding C++ Programming', 'SQL', 'Practice', 'Practice', 'Practice']);
  for (const a of DEMO_ACTIVITIES.filter((x) => x.type === 'Practice')) assert.ok(a.starterCode && a.hints && a.maxScore === undefined);
  for (const a of DEMO_ACTIVITIES.filter((x) => x.title.startsWith('Demo Debug'))) assert.ok(a.starterCode);
  assert.equal(new Set(DEMO_ACTIVITIES.map((a) => a.title)).size, DEMO_ACTIVITIES.length);
  for (const a of DEMO_ACTIVITIES.filter((x) => x.type === 'Coding')) assert.ok(a.testCases.length > 0);
  assert.ok(DEMO_ACTIVITIES.find((a) => a.type === 'SQL').sqlSpec);
});

test('demo cohort has unique NTTF batches and student emails, each student in a valid batch', () => {
  assert.equal(new Set(DEMO_BATCHES.map(([n]) => n)).size, DEMO_BATCHES.length);
  assert.ok(DEMO_BATCHES.every(([n]) => /^DCS 2025 Batch [A-Z]$/.test(n)));
  assert.equal(new Set(DEMO_STUDENTS.map(([, e]) => e)).size, DEMO_STUDENTS.length);
  assert.ok(DEMO_STUDENTS.every(([, , b]) => b >= 0 && b < DEMO_BATCHES.length));
});

test('syncCourseContent refreshes placeholder lessons in place, archives surplus ones and is idempotent', async () => {
  const title = 'Seed Sync Test 145';
  const user = await queryOne(`SELECT TOP 1 UserId AS Id FROM dbo.Users`);
  const subjectId = (await queryOne(
    `INSERT INTO dbo.Subjects (Title, Description, Status) OUTPUT INSERTED.SubjectId AS Id VALUES (@title, N'x', N'Active')`, { title })).Id;
  try {
    const placeholder = (t) => `# ${t}

This lesson body is seed content. Faculty replace it.`;
    const old = { [title]: [['Old topic', [['Old 1', 'o1', placeholder('Old 1')], ['Old 2', 'o2', placeholder('Old 2')], ['Old 3', 'o3', placeholder('Old 3')]]]] };
    const ids = await syncCourseContent({ [title]: subjectId }, user.Id, old);
    const topicId = ids[`${title}|0`];
    const before = await query(`SELECT LessonId FROM dbo.Lessons WHERE TopicId = @topicId ORDER BY OrderIndex`, { topicId });

    const fresh = { [title]: [['New topic', [['New 1', 'n1', 'REAL BODY 1'], ['New 2', 'n2', 'REAL BODY 2']]]] };
    for (let i = 0; i < 2; i++) await syncCourseContent({ [title]: subjectId }, user.Id, fresh);

    const rows = await query(`SELECT LessonId, Title, ContentBody, Objectives, Status FROM dbo.Lessons WHERE TopicId = @topicId ORDER BY OrderIndex`, { topicId });
    assert.equal(rows.length, 3);
    assert.deepEqual(rows.map((r) => r.LessonId), before.map((r) => r.LessonId));
    assert.deepEqual(rows.slice(0, 2).map((r) => [r.Title, r.ContentBody, r.Objectives, r.Status]),
      [['New 1', 'REAL BODY 1', 'n1', 'Published'], ['New 2', 'REAL BODY 2', 'n2', 'Published']]);
    assert.equal(rows[2].Status, 'Archived');
    assert.equal((await queryOne(`SELECT Title FROM dbo.Topics WHERE TopicId = @topicId`, { topicId })).Title, 'New topic');
  } finally {
    await query(`DELETE FROM dbo.Lessons WHERE TopicId IN (SELECT TopicId FROM dbo.Topics WHERE SubjectId = @subjectId)`, { subjectId });
    await query(`DELETE FROM dbo.Topics WHERE SubjectId = @subjectId`, { subjectId });
    await query(`DELETE FROM dbo.Subjects WHERE SubjectId = @subjectId`, { subjectId });
  }
});

after(() => closePool());

test('the demo SQL task is gradable: its expected result accepts the right answer', () => {
  const { expected } = DEMO_ACTIVITIES.find((a) => a.type === 'SQL').sqlSpec;
  assert.ok(resultsMatch(expected, { columns: ['Name'], rows: [{ Name: 'Asha' }, { Name: 'Cara' }] }));
});
