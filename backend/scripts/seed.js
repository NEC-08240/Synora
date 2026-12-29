/**
 * Idempotent development seed: reference data (Roles, Subjects), one demo batch,
 * one demo user per role, faculty allocations and a small published lesson tree and one Published activity of each type.
 * Run: ALLOW_SEED=1 SEED_PASSWORD=<12+ chars> node --env-file=.env scripts/seed.js
 * (uses DB_NAME from the env file). Demo passwords are development-only; see README "Demo accounts".
 */
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { query, queryOne, closePool } from '../src/db.js';
import { C_COURSE, renderLessonBody } from '../content/c-course.js';
import { SQL_COURSE, renderLessonBody as renderSqlLessonBody } from '../content/sql-course.js';
import { CPP_COURSE, renderCppLessonBody } from '../content/cpp-course.js';

const MIN_SEED_PASSWORD_LENGTH = 12;

/**
 * Safety gate, pure (no DB access) so it can be unit-tested. Throws when seeding must not run.
 */
export function assertSeedAllowed(env) {
  if (env.NODE_ENV === 'production') throw new Error('refusing to seed production');
  if (env.ALLOW_SEED !== '1') throw new Error('refusing to seed: set ALLOW_SEED=1 to confirm the target database is disposable');
  if (!env.SEED_PASSWORD || env.SEED_PASSWORD.length < MIN_SEED_PASSWORD_LENGTH) {
    throw new Error(`SEED_PASSWORD is required and must be at least ${MIN_SEED_PASSWORD_LENGTH} characters`);
  }
}

const ROLES = [
  ['Student', 'Learns, practises and submits activities'],
  ['Faculty', 'Authors content and grades assigned batches'],
  ['Administrator', 'Manages users, batches and assignments'],
];
const SUBJECTS = [
  ['C Programming', 'Procedural programming fundamentals in C'],
  ['C++ Programming', 'Object-oriented programming in C++'],
  ['DBMS/SQL', 'Relational database concepts and SQL'],
];
const USERS = [
  ['Administrator', 'Synora Admin', 'admin@synora.local'],
  ['Faculty', 'Dr. Priya Nair', 'faculty@synora.local'],
  ['Student', 'Arjun Menon', 'student@synora.local'],
];
// Demo cohort (NTTF-style diploma batches). Arjun (student@) is the first student of Batch A.
export const DEMO_BATCHES = [['DCS 2025 Batch A', '2025-26'], ['DCS 2025 Batch B', '2025-26']];
export const DEMO_STUDENTS = [
  ['Ananya Iyer', 'ananya.iyer@synora.local', 0], ['Rohan Deshmukh', 'rohan.deshmukh@synora.local', 0],
  ['Fatima Sheikh', 'fatima.sheikh@synora.local', 0], ['Karthik Reddy', 'karthik.reddy@synora.local', 0],
  ['Sneha Pillai', 'sneha.pillai@synora.local', 1], ['Vikram Singh', 'vikram.singh@synora.local', 1],
  ['Meera Nambiar', 'meera.nambiar@synora.local', 1], ['Imran Qureshi', 'imran.qureshi@synora.local', 1],
];
const TOPICS = {
  // Authored course content lives in content/c-course.js and content/cpp-course.js; lessons are [title, objectives, body] below.
  'C Programming': C_COURSE.map((t) => [t.topic, t.lessons.map((l) => [l.title, l.objectives.join('; '), renderLessonBody(l)])]),
  'C++ Programming': CPP_COURSE.map((t) => [t.topic, t.lessons.map((l) => [l.title, l.objectives.join('; '), renderCppLessonBody(l)])]),
  'DBMS/SQL': SQL_COURSE.map((t) => [t.topic, t.lessons.map((l) => [l.title, l.objectives.join('; '), renderSqlLessonBody(l)])]),
};

// One Published activity of each type. [subject, topic index (0-based), type, title, instructions, maxScore, extras]
// Coding language is implied by the subject (C vs C++); the schema has no language column.
export const DEMO_ACTIVITIES = [
  {
    subject: 'C Programming', topic: 0, type: 'Quiz', title: 'Demo Quiz: C basics', maxScore: 10,
    instructions: 'Answer the questions on C fundamentals.',
    questions: [
      ['Which function is the entry point of a C program?', 5, ['main', 'start', 'run'], 0],
      ['Which header declares printf?', 5, ['<stdio.h>', '<stdlib.h>', '<string.h>'], 0],
    ],
  },
  {
    subject: 'C Programming', topic: 0, type: 'Coding', title: 'Demo Coding (C): Sum of two numbers', maxScore: 20,
    instructions: 'Read two integers and print their sum.',
    starterCode: '#include <stdio.h>\n\nint main(void) {\n    return 0;\n}\n',
    testCases: [['2 3', '5'], ['-4 10', '6']],
  },
  {
    subject: 'C++ Programming', topic: 0, type: 'Coding', title: 'Demo Coding (C++): Sum of two numbers', maxScore: 20,
    instructions: 'Read two integers with cin and print their sum.',
    starterCode: '#include <iostream>\n\nint main() {\n    return 0;\n}\n',
    testCases: [['2 3', '5'], ['-4 10', '6']],
  },
  {
    subject: 'DBMS/SQL', topic: 1, type: 'SQL', title: 'Demo SQL: Students above 80', maxScore: 20,
    instructions: 'Return the names of students scoring above 80, ordered by name.',
    sqlSpec: {
      setup: "CREATE TABLE Students (Name VARCHAR(50), Score INT); INSERT INTO Students VALUES ('Asha', 91), ('Ben', 72), ('Cara', 85);",
      expected: { columns: ['Name'], rows: [['Asha'], ['Cara']], orderMatters: true },
    },
  },
  {
    subject: 'C Programming', topic: 2, type: 'Assignment', title: 'Demo Assignment: Array report', maxScore: 50,
    instructions: 'Write a short report with code on array traversal and pointer arithmetic, and paste it in the answer box.',
  },
  // Debugging tasks (synopsis 5.2): the starter code runs but is wrong; the student fixes it.
  {
    subject: 'C Programming', topic: 1, type: 'Coding', title: 'Demo Debug (C): Sum from 1 to n', maxScore: 20,
    hints: 'Check which values of i the loop actually visits.',
    instructions: 'This program should read n and print 1 + 2 + ... + n, but the answer is wrong. Find the bug and fix it.',
    starterCode: '#include <stdio.h>\n\nint main(void) {\n    int n, sum = 0;\n    scanf("%d", &n);\n    for (int i = 1; i < n; i++) {\n        sum += i;\n    }\n    printf("%d\\n", sum);\n    return 0;\n}\n',
    testCases: [['5', '15'], ['10', '55']],
  },
  {
    subject: 'C++ Programming', topic: 1, type: 'Coding', title: 'Demo Debug (C++): Largest of three', maxScore: 20,
    hints: 'Try three negative numbers. What does largest start as?',
    instructions: 'This program should print the largest of three integers, but it is wrong for some inputs. Find the bug and fix it.',
    starterCode: '#include <iostream>\n\nint main() {\n    int largest = 0, x;\n    for (int i = 0; i < 3; i++) {\n        std::cin >> x;\n        if (x > largest) largest = x;\n    }\n    std::cout << largest << "\\n";\n    return 0;\n}\n',
    testCases: [['3 9 4', '9'], ['-5 -2 -8', '-2']],
  },
  {
    subject: 'DBMS/SQL', topic: 1, type: 'SQL', title: 'Demo Debug (SQL): Pass list', maxScore: 20,
    hints: 'Should a score of exactly 80 pass?',
    instructions: 'This query should return the names of students who scored 80 or more, ordered by name. One student is missing. Fix the query.',
    starterCode: 'SELECT Name FROM Students WHERE Score > 80 ORDER BY Name;\n',
    sqlSpec: {
      setup: "CREATE TABLE Students (Name VARCHAR(50), Score INT); INSERT INTO Students VALUES ('Asha', 91), ('Ben', 80), ('Cara', 72);",
      expected: { columns: ['Name'], rows: [['Asha'], ['Ben']], orderMatters: true },
    },
  },
  // Guided exercises (synopsis 5.2): ungraded Practice with numbered steps, partial code and a hint.
  {
    subject: 'C Programming', topic: 1, type: 'Practice', title: 'Demo Guided (C): Count the even numbers',
    instructions: 'Read n, then n integers, and print how many are even.\n1. Run the code with input: 4 1 2 3 4\n2. Add the test for an even number inside the loop.\n3. Run it again; it should print 2.',
    hints: 'A number is even when the remainder after dividing by 2 is zero: x % 2 == 0.',
    starterCode: '#include <stdio.h>\n\nint main(void) {\n    int n, evens = 0;\n    scanf("%d", &n);\n    for (int i = 0; i < n; i++) {\n        int x;\n        scanf("%d", &x);\n        /* Step 2: add 1 to evens when x is even */\n    }\n    printf("%d\\n", evens);\n    return 0;\n}\n',
  },
  {
    subject: 'C++ Programming', topic: 1, type: 'Practice', title: 'Demo Guided (C++): Reverse a word',
    instructions: 'Read one word and print it backwards.\n1. Run the code with input: synora\n2. Add a loop that appends the characters of word to reversed, last one first.\n3. Run it again; it should print aronys.',
    hints: 'Loop i from word.size() - 1 down to 0 and use reversed += word[i]. Use int for i so the loop can end.',
    starterCode: '#include <iostream>\n#include <string>\n\nint main() {\n    std::string word;\n    std::cin >> word;\n    std::string reversed;\n    // Step 2: build reversed from the characters of word, last one first\n    std::cout << reversed << "\\n";\n    return 0;\n}\n',
  },
  {
    subject: 'DBMS/SQL', topic: 1, type: 'Practice', title: 'Demo Guided (SQL): Filter and sort',
    instructions: 'Find the books that cost more than 200, cheapest first.\n1. Run the code to see every row.\n2. Add a WHERE clause on Price.\n3. Add ORDER BY Price and run it again.',
    hints: 'The order of the clauses is SELECT, FROM, WHERE, ORDER BY.',
    starterCode: 'CREATE TABLE Books (Title VARCHAR(50), Price INT);\nINSERT INTO Books VALUES (\'C Basics\', 250), (\'SQL Guide\', 400), (\'Networks\', 150);\n\n-- Step 1: run this as it is\nSELECT Title, Price FROM Books;\n',
  },
];

async function ensure(selectSql, insertSql, params) {
  const existing = await queryOne(selectSql, params);
  if (existing) return existing.Id;
  const row = await queryOne(insertSql, params);
  return row.Id;
}

async function seedActivity(a, topicId, by) {
  const activityId = await ensure(
    `SELECT ActivityId AS Id FROM dbo.Activities WHERE TopicId = @topicId AND Title = @title`,
    `INSERT INTO dbo.Activities (TopicId, Title, Instructions, ActivityType, IsGraded, MaxScore, StarterCode, Hints, Status, CreatedBy)
     OUTPUT INSERTED.ActivityId AS Id VALUES (@topicId, @title, @instructions, @type, @isGraded, @maxScore, @starterCode, @hints, N'Published', @by)`,
    { topicId, title: a.title, instructions: a.instructions, type: a.type, isGraded: a.type !== 'Practice', maxScore: a.maxScore ?? null, starterCode: a.starterCode ?? null, hints: a.hints ?? null, by },
  );
  for (const [i, [text, points, options, correct]] of (a.questions ?? []).entries()) {
    const questionId = await ensure(
      `SELECT QuestionId AS Id FROM dbo.QuizQuestions WHERE ActivityId = @activityId AND OrderIndex = @orderIndex`,
      `INSERT INTO dbo.QuizQuestions (ActivityId, QuestionText, Points, OrderIndex) OUTPUT INSERTED.QuestionId AS Id VALUES (@activityId, @text, @points, @orderIndex)`,
      { activityId, text, points, orderIndex: i + 1 },
    );
    for (const [j, optionText] of options.entries()) {
      await ensure(
        `SELECT OptionId AS Id FROM dbo.QuizOptions WHERE QuestionId = @questionId AND OrderIndex = @orderIndex`,
        `INSERT INTO dbo.QuizOptions (QuestionId, OptionText, IsCorrect, OrderIndex) OUTPUT INSERTED.OptionId AS Id VALUES (@questionId, @optionText, @isCorrect, @orderIndex)`,
        { questionId, optionText, isCorrect: j === correct ? 1 : 0, orderIndex: j + 1 },
      );
    }
  }
  for (const [i, [inputData, expectedOutput]] of (a.testCases ?? []).entries()) {
    await ensure(
      `SELECT TestCaseId AS Id FROM dbo.TestCases WHERE ActivityId = @activityId AND OrderIndex = @orderIndex`,
      `INSERT INTO dbo.TestCases (ActivityId, InputData, ExpectedOutput, OrderIndex) OUTPUT INSERTED.TestCaseId AS Id VALUES (@activityId, @inputData, @expectedOutput, @orderIndex)`,
      { activityId, inputData, expectedOutput, orderIndex: i + 1 },
    );
  }
  if (a.sqlSpec) {
    await ensure(
      `SELECT ActivityId AS Id FROM dbo.SqlTaskSpecs WHERE ActivityId = @activityId`,
      `INSERT INTO dbo.SqlTaskSpecs (ActivityId, SetupScript, ExpectedResult) OUTPUT INSERTED.ActivityId AS Id VALUES (@activityId, @setup, @expected)`,
      { activityId, setup: a.sqlSpec.setup, expected: JSON.stringify(a.sqlSpec.expected) },
    );
  }
  return activityId;
}

const PLACEHOLDER_MARK = '%This lesson body is seed content%';

/**
 * Upserts the authored course tree in place, keyed by (Subject, Topic OrderIndex) and (Topic, Lesson OrderIndex),
 * so re-running the seed refreshes titles/bodies and keeps LessonId/TopicId (progress and events keep their FKs).
 * Rows past the authored length that still hold the old placeholder body are archived, never deleted.
 * Overwrites faculty edits to seeded lessons: the seed is for disposable dev/test databases only.
 */
export async function syncCourseContent(subjectIds, createdBy, topicsBySubject = TOPICS) {
  const topicIds = {};
  for (const [subjectTitle, topics] of Object.entries(topicsBySubject)) {
    const subjectId = subjectIds[subjectTitle];
    for (const [tIndex, [topicTitle, lessons]] of topics.entries()) {
      const topicId = await ensure(
        `SELECT TopicId AS Id FROM dbo.Topics WHERE SubjectId = @subjectId AND OrderIndex = @orderIndex`,
        `INSERT INTO dbo.Topics (SubjectId, Title, OrderIndex, Status, CreatedBy) OUTPUT INSERTED.TopicId AS Id
         VALUES (@subjectId, @title, @orderIndex, N'Published', @by)`,
        { subjectId, title: topicTitle, orderIndex: tIndex + 1, by: createdBy },
      );
      await query(`UPDATE dbo.Topics SET Title = @title, Status = N'Published' WHERE TopicId = @topicId`, { topicId, title: topicTitle });
      topicIds[`${subjectTitle}|${tIndex}`] = topicId;
      for (const [lIndex, [lessonTitle, objective, authoredBody]] of lessons.entries()) {
        const params = { topicId, title: lessonTitle, body: authoredBody, objective, orderIndex: lIndex + 1 };
        await ensure(
          `SELECT LessonId AS Id FROM dbo.Lessons WHERE TopicId = @topicId AND OrderIndex = @orderIndex`,
          `INSERT INTO dbo.Lessons (TopicId, Title, ContentBody, Objectives, OrderIndex, Status) OUTPUT INSERTED.LessonId AS Id
           VALUES (@topicId, @title, @body, @objective, @orderIndex, N'Published')`,
          params,
        );
        await query(
          `UPDATE dbo.Lessons SET Title = @title, ContentBody = @body, Objectives = @objective, Status = N'Published'
           WHERE TopicId = @topicId AND OrderIndex = @orderIndex`,
          params,
        );
      }
      await query(
        `UPDATE dbo.Lessons SET Status = N'Archived'
         WHERE TopicId = @topicId AND OrderIndex > @count AND Status <> N'Archived' AND ContentBody LIKE @mark`,
        { topicId, count: lessons.length, mark: PLACEHOLDER_MARK },
      );
    }
    // Topics past the authored list: archive when no live lesson remains.
    await query(
      `UPDATE t SET Status = N'Archived' FROM dbo.Topics t
       WHERE t.SubjectId = @subjectId AND t.OrderIndex > @count AND t.Status <> N'Archived'
         AND NOT EXISTS (SELECT 1 FROM dbo.Lessons l WHERE l.TopicId = t.TopicId AND l.Status <> N'Archived')`,
      { subjectId, count: topics.length },
    );
  }
  return topicIds;
}

async function main() {
  assertSeedAllowed(process.env);
  console.log(`Seeding target database ${process.env.DB_NAME} on ${process.env.DB_SERVER}`);
  const demoPassword = process.env.SEED_PASSWORD;

  for (const [name, description] of ROLES) {
    await ensure(
      `SELECT RoleId AS Id FROM dbo.Roles WHERE RoleName = @name`,
      `INSERT INTO dbo.Roles (RoleName, Description) OUTPUT INSERTED.RoleId AS Id VALUES (@name, @description)`,
      { name, description },
    );
  }
  const subjectIds = {};
  for (const [title, description] of SUBJECTS) {
    subjectIds[title] = await ensure(
      `SELECT SubjectId AS Id FROM dbo.Subjects WHERE Title = @title`,
      `INSERT INTO dbo.Subjects (Title, Description, Status) OUTPUT INSERTED.SubjectId AS Id VALUES (@title, @description, N'Active')`,
      { title, description },
    );
  }

  const hash = await bcrypt.hash(demoPassword, 10);
  const userIds = {};
  for (const [role, name, email] of USERS) {
    userIds[role] = await ensure(
      `SELECT UserId AS Id FROM dbo.Users WHERE Email = @email`,
      `INSERT INTO dbo.Users (RoleId, Name, Email, PasswordHash) OUTPUT INSERTED.UserId AS Id
       SELECT RoleId, @name, @email, @hash FROM dbo.Roles WHERE RoleName = @role`,
      { role, name, email, hash },
    );
  }

  // Rename the pre-NTTF demo batch in place so re-seeding an older test DB does not leave a stray batch.
  await query(`UPDATE dbo.Batches SET Name = @name, AcademicYear = @year WHERE Name = N'BCA 2026 - Section A' AND NOT EXISTS (SELECT 1 FROM dbo.Batches WHERE Name = @name)`,
    { name: DEMO_BATCHES[0][0], year: DEMO_BATCHES[0][1] });
  const batchIds = [];
  for (const [name, year] of DEMO_BATCHES) {
    batchIds.push(await ensure(
      `SELECT BatchId AS Id FROM dbo.Batches WHERE Name = @name`,
      `INSERT INTO dbo.Batches (Name, AcademicYear, Status, CreatedBy) OUTPUT INSERTED.BatchId AS Id VALUES (@name, @year, N'Active', @by)`,
      { name, year, by: userIds.Administrator },
    ));
  }
  await query(`UPDATE dbo.Users SET BatchId = @batchId WHERE UserId = @id AND BatchId IS NULL`, { batchId: batchIds[0], id: userIds.Student });
  const studentIds = [userIds.Student];
  for (const [name, email, batch] of DEMO_STUDENTS) {
    const id = await ensure(
      `SELECT UserId AS Id FROM dbo.Users WHERE Email = @email`,
      `INSERT INTO dbo.Users (RoleId, Name, Email, PasswordHash, BatchId) OUTPUT INSERTED.UserId AS Id
       SELECT RoleId, @name, @email, @hash, @batchId FROM dbo.Roles WHERE RoleName = N'Student'`,
      { name, email, hash, batchId: batchIds[batch] },
    );
    studentIds.push(id);
  }

  for (const batchId of batchIds) {
    for (const subjectId of Object.values(subjectIds)) {
      await ensure(
        `SELECT AssignmentId AS Id FROM dbo.FacultyAssignments WHERE BatchId = @batchId AND SubjectId = @subjectId`,
        `INSERT INTO dbo.FacultyAssignments (BatchId, SubjectId, FacultyId, AssignedBy) OUTPUT INSERTED.AssignmentId AS Id
         VALUES (@batchId, @subjectId, @facultyId, @by)`,
        { batchId, subjectId, facultyId: userIds.Faculty, by: userIds.Administrator },
      );
    }
  }

  const topicIds = await syncCourseContent(subjectIds, userIds.Faculty);

  const activityIds = [];
  for (const a of DEMO_ACTIVITIES) activityIds.push(await seedActivity(a, topicIds[`${a.subject}|${a.topic}`], userIds.Faculty));

  // A few ungraded assignment submissions so the faculty grading queue has something to show.
  const assignmentId = activityIds[DEMO_ACTIVITIES.findIndex((a) => a.type === 'Assignment')];
  for (const studentId of studentIds.slice(0, 4)) {
    await ensure(
      `SELECT SubmissionId AS Id FROM dbo.Submissions WHERE StudentId = @studentId AND ActivityId = @activityId AND AttemptNo = 1`,
      `INSERT INTO dbo.Submissions (StudentId, ActivityId, AttemptNo, SubmittedContent, Status) OUTPUT INSERTED.SubmissionId AS Id
       VALUES (@studentId, @activityId, 1, N'Array report (demo submission)', N'Submitted')`,
      { studentId, activityId: assignmentId },
    );
  }

  const counts = await queryOne(
    `SELECT (SELECT COUNT(*) FROM dbo.Users) AS Users, (SELECT COUNT(*) FROM dbo.Topics) AS Topics, (SELECT COUNT(*) FROM dbo.Lessons) AS Lessons`,
  );
  console.log(`Seed complete for ${process.env.DB_NAME}:`, counts);
}

// Run only when executed directly, so tests can import assertSeedAllowed without seeding.
const isDirectRun = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  try {
    await main();
  } finally {
    await closePool();
  }
}
