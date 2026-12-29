// End-to-end check of a running site with the seeded demo data (issue #81).
// Usage: node --env-file=.env scripts/e2e.js [baseUrl]
// Adds real attempts for one demo student, so run it against demo data only.
import assert from 'node:assert/strict';

const base = `${process.argv[2] ?? 'http://localhost:4000'}/api/v1`;
const password = process.env.SEED_PASSWORD;
assert(password, 'SEED_PASSWORD is not set (use --env-file)');
const studentEmail = process.env.E2E_STUDENT ?? 'student@synora.local';

async function login(email) {
  let cookie = '';
  const call = async (method, path, body) => {
    const send = () => fetch(base + path, {
      method,
      headers: { cookie, ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
    let res = await send();
    for (let i = 0; res.status === 429 && i < 3; i++) {
      // The per-user code-run limit is deliberate; wait it out.
      await new Promise((done) => setTimeout(done, 30000));
      res = await send();
    }
    cookie = res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ') || cookie;
    const data = await res.json().catch(() => null);
    assert(res.ok, `${method} ${path} -> ${res.status} ${data?.error ?? ''}`);
    return data;
  };
  await call('POST', '/auth/login', { email, password });
  return call;
}

/** Every activity the user can see, keyed by title. */
async function activitiesByTitle(call) {
  const found = new Map();
  for (const s of (await call('GET', '/subjects')).subjects) {
    for (const t of (await call('GET', `/subjects/${s.subjectId}/topics`)).topics) {
      for (const a of (await call('GET', `/topics/${t.topicId}/activities`)).activities) found.set(a.title, a.activityId);
    }
  }
  return found;
}

const student = await login(studentEmail);
const faculty = await login('faculty@synora.local');
const activities = await activitiesByTitle(student);
const id = (title) => {
  assert(activities.has(title), `demo activity missing: ${title}`);
  return activities.get(title);
};
const submit = (title, body) => student('POST', `/activities/${id(title)}/submissions`, body);
const step = (name) => console.log(`PASS  ${name}`);
step('log in as student and faculty');

const quiz = (await student('GET', `/activities/${id('Demo Quiz: C basics')}`)).activity;
const answers = quiz.questions.map((q) => ({
  questionId: q.questionId,
  optionId: q.options.find((o) => ['main', '<stdio.h>'].includes(o.optionText)).optionId,
}));
assert.equal(Number((await submit('Demo Quiz: C basics', { answers })).score), 10);
step('quiz scores 10/10');

const C = '#include <stdio.h>\nint main(void){int a,b;scanf("%d %d",&a,&b);printf("%d\\n",a+b);}\n';
const CPP = '#include <iostream>\nint main(){int a,b;std::cin>>a>>b;std::cout<<a+b<<std::endl;}\n';
for (const [title, source] of [['Demo Coding (C): Sum of two numbers', C], ['Demo Coding (C++): Sum of two numbers', CPP]]) {
  const out = await submit(title, { source });
  assert.equal(Number(out.score), 20, `${title}: ${JSON.stringify(out)}`);
  step(`${title} passes ${out.passed}/${out.total}`);
}

const sql = 'SELECT Name FROM Students WHERE Score > 80 ORDER BY Name';
assert.equal(Number((await submit('Demo SQL: Students above 80', { sql })).score), 20);
step('SQL query scores 20/20');

const work = await submit('Demo Assignment: Array report', { content: 'Arrays decay to pointers: a[i] is *(a + i).' });
assert.equal(work.status, 'Submitted');
await faculty('PATCH', `/submissions/${work.submissionId}/grade`, { score: 40, feedback: 'Checked by the end-to-end script.' });
const graded = await student('GET', `/submissions/${work.submissionId}`);
assert.equal(Number(graded.score), 40);
assert.equal(graded.feedback, 'Checked by the end-to-end script.');
step('assignment graded by faculty, student sees score and feedback');

// Debugging tasks: the starter code must lose marks and the one-line fix must get full marks.
for (const [title, key, from, to] of [
  ['Demo Debug (C): Sum from 1 to n', 'source', 'i < n', 'i <= n'],
  ['Demo Debug (C++): Largest of three', 'source', 'largest = 0', 'largest = -2147483647'],
  ['Demo Debug (SQL): Pass list', 'sql', '> 80', '>= 80'],
]) {
  const { starterCode } = (await student('GET', `/activities/${id(title)}`)).activity;
  assert(starterCode?.includes(from), `${title}: unexpected starter code`);
  const broken = await submit(title, { [key]: starterCode });
  assert(Number(broken.score) < 20, `${title}: broken starter scored ${broken.score}`);
  const fixed = await submit(title, { [key]: starterCode.replace(from, to) });
  assert.equal(Number(fixed.score), 20, `${title}: ${JSON.stringify(fixed)}`);
  step(`${title} broken scores ${broken.score}/20, fixed 20/20`);
}
