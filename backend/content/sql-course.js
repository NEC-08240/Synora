/**
 * Beginner DBMS/SQL course (subject "DBMS/SQL"). Authored data; scripts/seed.js renders it into Topics/Lessons.
 * Target dialect is T-SQL (SQL Server): the practice sandbox is a separate SQL Server database whose schema `sbx` starts EMPTY
 * and is rolled back after every run, so every example carries its own `setup` script (CREATE TABLE + INSERT) and a query.
 * Expected results were derived by hand and are UNVERIFIED against a live sandbox.
 * The sandbox validator rejects EXEC, COMMIT, ROLLBACK, TRAN/TRANSACTION and USE, so transaction commands appear in theory only.
 * `expected` is an array of rows, header row first; every query has an ORDER BY (or one row) so the order is deterministic.
 */
const SETUP = `CREATE TABLE Dept (DeptId INT PRIMARY KEY, DeptName VARCHAR(30) NOT NULL);
CREATE TABLE Student (StudentId INT PRIMARY KEY, Name VARCHAR(30) NOT NULL, DeptId INT NULL REFERENCES Dept(DeptId), Score INT NOT NULL);
CREATE TABLE Course (CourseId INT PRIMARY KEY, Title VARCHAR(30) NOT NULL, Credits INT NOT NULL);
CREATE TABLE Enrol (StudentId INT NOT NULL REFERENCES Student(StudentId), CourseId INT NOT NULL REFERENCES Course(CourseId), Grade INT NOT NULL, PRIMARY KEY (StudentId, CourseId));
INSERT INTO Dept VALUES (1, 'CSE'), (2, 'ECE'), (3, 'MECH');
INSERT INTO Student VALUES (1, 'Asha', 1, 91), (2, 'Ben', 1, 72), (3, 'Cara', 2, 85), (4, 'Dev', 2, 64), (5, 'Esha', NULL, 78);
INSERT INTO Course VALUES (1, 'Databases', 4), (2, 'Networks', 3), (3, 'Algorithms', 4);
INSERT INTO Enrol VALUES (1, 1, 90), (1, 3, 85), (2, 1, 70), (3, 2, 88), (4, 2, 60);`;
const ACCT = `CREATE TABLE Acct (AccId INT PRIMARY KEY, Bal INT NOT NULL CHECK (Bal >= 0));
INSERT INTO Acct VALUES (1, 500), (2, 300);`;
const SCHEMA_NOTE = 'Sample data used by these lessons: Dept(DeptId, DeptName), Student(StudentId, Name, DeptId, Score), Course(CourseId, Title, Credits), Enrol(StudentId, CourseId, Grade). On a lesson page these tables are created for you on every Run, so type only your query; the sandbox is reset after each run.';
const TRANSFER = 'UPDATE Acct SET Bal = CASE AccId WHEN 1 THEN Bal - 200 WHEN 2 THEN Bal + 200 END WHERE AccId IN (1, 2);';

const ex = (title, code, expected, setup = SETUP) => ({ title, setup, code, expected });
const pr = (task, starter, setup = SETUP) => ({ task, setup, starter });

export const SQL_COURSE = [
  { topic: 'The Relational Model', lessons: [
    { title: 'Tables, rows and columns',
      objectives: ['Describe a relation as a table of rows (tuples) and columns (attributes)', 'Read every row with SELECT *'],
      theory: ['A relational database stores data in tables. A row is one record; a column is one attribute with a data type.', 'Rows have no inherent order; ask for an order with ORDER BY.', '`SELECT * FROM table;` returns all columns and rows.', SCHEMA_NOTE],
      examples: [
        ex('All students', 'SELECT * FROM Student ORDER BY StudentId;', [['StudentId', 'Name', 'DeptId', 'Score'], [1, 'Asha', 1, 91], [2, 'Ben', 1, 72], [3, 'Cara', 2, 85], [4, 'Dev', 2, 64], [5, 'Esha', 'NULL', 78]]),
        ex('All departments', 'SELECT * FROM Dept ORDER BY DeptId;', [['DeptId', 'DeptName'], [1, 'CSE'], [2, 'ECE'], [3, 'MECH']])],
      practice: pr('List every row of the Course table ordered by CourseId.', "SELECT 'Hello, Synora!' AS greeting;\n-- Replace this with your own query on Course.") },
    { title: 'Primary keys and foreign keys',
      objectives: ['Explain what a primary key guarantees', 'Explain how a foreign key links two tables'],
      theory: ['A primary key (PK) uniquely identifies each row and cannot be NULL. Student.StudentId is the PK of Student.', 'A foreign key (FK) is a column whose values must exist in another table\'s key: Student.DeptId refers to Dept.DeptId.', 'A composite key uses more than one column: Enrol(StudentId, CourseId).', 'A FK column may be NULL when the link is optional (Esha has no department).'],
      examples: [
        ex('Find a row by its key', 'SELECT Name FROM Student WHERE StudentId = 3;', [['Name'], ['Cara']]),
        ex('Rows in the linking table', 'SELECT StudentId, CourseId, Grade FROM Enrol ORDER BY StudentId, CourseId;', [['StudentId', 'CourseId', 'Grade'], [1, 1, 90], [1, 3, 85], [2, 1, 70], [3, 2, 88], [4, 2, 60]])],
      practice: pr('Return the Title of the course whose CourseId is 2.', 'SELECT /* TODO */ FROM Course WHERE /* TODO */;') }] },

  { topic: 'Querying with SELECT', lessons: [
    { title: 'Choosing columns, aliases and DISTINCT',
      objectives: ['Select specific columns and compute expressions', 'Rename output columns with AS', 'Remove duplicates with DISTINCT'],
      theory: ['List only the columns you need: `SELECT Name, Score FROM Student;`.', 'Expressions work in the select list: `Score + 5`. Name the result with `AS`.', '`DISTINCT` removes duplicate rows from the result.', 'NULL sorts first in SQL Server when ordering ascending.'],
      examples: [
        ex('Alias and arithmetic', 'SELECT Name AS Student, Score + 5 AS Bonus FROM Student ORDER BY StudentId;', [['Student', 'Bonus'], ['Asha', 96], ['Ben', 77], ['Cara', 90], ['Dev', 69], ['Esha', 83]]),
        ex('DISTINCT values', 'SELECT DISTINCT DeptId FROM Student ORDER BY DeptId;', [['DeptId'], ['NULL'], [1], [2]])],
      practice: pr('Return each distinct Credits value from Course, highest first.', 'SELECT DISTINCT /* TODO */ FROM Course /* TODO */;') },
    { title: 'Sorting and limiting rows',
      objectives: ['Sort with ORDER BY ASC and DESC', 'Return the first N rows with TOP'],
      theory: ['`ORDER BY col DESC` sorts high to low; the default is ASC.', 'Sort by several columns: `ORDER BY DeptId, Score DESC`.', 'T-SQL limits rows with `TOP n` right after SELECT (other dialects use LIMIT).', 'Always pair TOP with ORDER BY, otherwise which rows you get is arbitrary.'],
      examples: [
        ex('Highest score first', 'SELECT Name, Score FROM Student ORDER BY Score DESC;', [['Name', 'Score'], ['Asha', 91], ['Cara', 85], ['Esha', 78], ['Ben', 72], ['Dev', 64]]),
        ex('Top two scores', 'SELECT TOP 2 Name, Score FROM Student ORDER BY Score DESC;', [['Name', 'Score'], ['Asha', 91], ['Cara', 85]])],
      practice: pr('Return the name and score of the student with the lowest score.', 'SELECT TOP /* TODO */ Name, Score FROM Student ORDER BY /* TODO */;') }] },

  { topic: 'Filtering Rows', lessons: [
    { title: 'WHERE with comparisons and AND/OR/NOT',
      objectives: ['Filter rows with comparison operators', 'Combine conditions with AND, OR and NOT'],
      theory: ['`WHERE` keeps only rows for which the condition is true.', 'Operators: `=  <>  <  <=  >  >=`.', 'AND binds tighter than OR; use parentheses to be explicit.', 'A comparison with NULL is never true (see the next lesson).'],
      examples: [
        ex('Scores above 80', 'SELECT Name FROM Student WHERE Score > 80 ORDER BY Name;', [['Name'], ['Asha'], ['Cara']]),
        ex('Two conditions', 'SELECT Name, Score FROM Student WHERE DeptId = 2 AND Score >= 70;', [['Name', 'Score'], ['Cara', 85]])],
      practice: pr('Return names of students in department 1 whose score is below 80.', 'SELECT Name FROM Student WHERE /* TODO */;') },
    { title: 'LIKE, IN, BETWEEN and NULL',
      objectives: ['Match patterns with LIKE', 'Use IN and BETWEEN', 'Test for NULL with IS NULL'],
      theory: ['`LIKE` patterns: `%` matches any run of characters, `_` matches one. Default SQL Server collation is case-insensitive.', '`col IN (1, 2)` is shorthand for several OR tests; `BETWEEN a AND b` is inclusive at both ends.', 'NULL means unknown. Use `IS NULL` / `IS NOT NULL`, never `= NULL`.'],
      examples: [
        ex('Names ending in a', "SELECT Name FROM Student WHERE Name LIKE '%a' ORDER BY Name;", [['Name'], ['Asha'], ['Cara'], ['Esha']]),
        ex('NULL or a score range', 'SELECT Name FROM Student WHERE DeptId IS NULL OR Score BETWEEN 60 AND 72 ORDER BY Name;', [['Name'], ['Ben'], ['Dev'], ['Esha']])],
      practice: pr('Return names of students whose DeptId is 1 or 2 and whose name starts with the letter C or A.', 'SELECT Name FROM Student WHERE DeptId IN (/* TODO */) AND /* TODO */;') }] },

  { topic: 'Joins', lessons: [
    { title: 'INNER JOIN',
      objectives: ['Combine rows from two or more tables on a key', 'Use table aliases'],
      theory: ['`INNER JOIN ... ON a.key = b.key` keeps only rows that match on both sides.', 'Give tables short aliases (`Student s`) and qualify columns (`s.Name`).', 'Chain joins to reach a third table; each JOIN adds one ON condition.', 'Rows with a NULL key (Esha) never match, so an inner join drops them.'],
      examples: [
        ex('Student with department', 'SELECT s.Name, d.DeptName FROM Student s INNER JOIN Dept d ON s.DeptId = d.DeptId ORDER BY s.Name;', [['Name', 'DeptName'], ['Asha', 'CSE'], ['Ben', 'CSE'], ['Cara', 'ECE'], ['Dev', 'ECE']]),
        ex('Three tables', 'SELECT s.Name, c.Title, e.Grade FROM Enrol e JOIN Student s ON s.StudentId = e.StudentId JOIN Course c ON c.CourseId = e.CourseId WHERE e.Grade >= 85 ORDER BY s.Name, c.Title;', [['Name', 'Title', 'Grade'], ['Asha', 'Algorithms', 85], ['Asha', 'Databases', 90], ['Cara', 'Networks', 88]])],
      practice: pr('List each course Title with the Name of every student enrolled in it, ordered by Title then Name.', 'SELECT c.Title, s.Name FROM Enrol e /* TODO joins */ ORDER BY c.Title, s.Name;') },
    { title: 'LEFT, RIGHT and FULL joins',
      objectives: ['Keep unmatched rows with an outer join', 'Find rows with no match using IS NULL'],
      theory: ['`LEFT JOIN` keeps every row of the left table; missing right-side columns become NULL.', '`RIGHT JOIN` is the mirror image; `FULL JOIN` keeps unmatched rows from both sides.', 'Anti-join pattern: LEFT JOIN, then `WHERE right.key IS NULL` finds left rows with no match.'],
      examples: [
        ex('Keep every student', 'SELECT s.Name, d.DeptName FROM Student s LEFT JOIN Dept d ON s.DeptId = d.DeptId ORDER BY s.Name;', [['Name', 'DeptName'], ['Asha', 'CSE'], ['Ben', 'CSE'], ['Cara', 'ECE'], ['Dev', 'ECE'], ['Esha', 'NULL']]),
        ex('Departments with no students', 'SELECT d.DeptName, s.Name FROM Dept d LEFT JOIN Student s ON s.DeptId = d.DeptId WHERE s.StudentId IS NULL;', [['DeptName', 'Name'], ['MECH', 'NULL']])],
      practice: pr('List every student Name with the Title of each course they take; students with no enrolment must still appear with NULL.', 'SELECT s.Name, c.Title FROM Student s /* TODO */ ORDER BY s.Name, c.Title;') }] },

  { topic: 'Aggregates and Grouping', lessons: [
    { title: 'COUNT, SUM, AVG, MIN and MAX',
      objectives: ['Summarise a column with aggregate functions', 'Explain how NULLs and integer maths affect results'],
      theory: ['Aggregates collapse many rows to one: COUNT, SUM, AVG, MIN, MAX.', '`COUNT(*)` counts rows; `COUNT(col)` counts non-NULL values.', 'AVG of an INT column is an integer in T-SQL (390 / 5 = 78); multiply by 1.0 to get decimals.'],
      examples: [
        ex('Count rows and non-NULLs', 'SELECT COUNT(*) AS Total, COUNT(DeptId) AS WithDept FROM Student;', [['Total', 'WithDept'], [5, 4]]),
        ex('Summary statistics', 'SELECT AVG(Score) AS AvgScore, MIN(Score) AS Lo, MAX(Score) AS Hi, SUM(Score) AS Total FROM Student;', [['AvgScore', 'Lo', 'Hi', 'Total'], [78, 64, 91, 390]])],
      practice: pr('Return the total Credits across all courses and the number of courses.', 'SELECT /* TODO */ FROM Course;') },
    { title: 'GROUP BY and HAVING',
      objectives: ['Aggregate per group with GROUP BY', 'Filter groups with HAVING'],
      theory: ['`GROUP BY col` makes one result row per distinct value; every selected column is either grouped or aggregated.', '`WHERE` filters rows before grouping; `HAVING` filters groups after aggregation.', 'Logical order: FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY.'],
      examples: [
        ex('Per department', 'SELECT DeptId, COUNT(*) AS N, MAX(Score) AS TopScore FROM Student WHERE DeptId IS NOT NULL GROUP BY DeptId ORDER BY DeptId;', [['DeptId', 'N', 'TopScore'], [1, 2, 91], [2, 2, 85]]),
        ex('Groups with two or more rows', 'SELECT CourseId, AVG(Grade) AS AvgGrade FROM Enrol GROUP BY CourseId HAVING COUNT(*) >= 2 ORDER BY CourseId;', [['CourseId', 'AvgGrade'], [1, 80], [2, 74]])],
      practice: pr('For each StudentId in Enrol return how many courses they take, only for students taking 2 or more.', 'SELECT StudentId, COUNT(*) AS Courses FROM Enrol GROUP BY /* TODO */ HAVING /* TODO */;') }] },

  { topic: 'Subqueries', lessons: [
    { title: 'Scalar and IN subqueries',
      objectives: ['Use a single-value subquery in a comparison', 'Use IN with a list produced by a subquery'],
      theory: ['A subquery is a SELECT inside parentheses within another statement.', 'A scalar subquery returns one value and can sit where a value is expected.', '`col IN (SELECT ...)` tests membership in the subquery result.', 'Many IN subqueries can also be written as joins; pick whichever reads clearer.'],
      examples: [
        ex('Above the average score', 'SELECT Name FROM Student WHERE Score > (SELECT AVG(Score) FROM Student) ORDER BY Name;', [['Name'], ['Asha'], ['Cara']]),
        ex('Students in course 1', 'SELECT Name FROM Student WHERE StudentId IN (SELECT StudentId FROM Enrol WHERE CourseId = 1) ORDER BY Name;', [['Name'], ['Asha'], ['Ben']])],
      practice: pr('Return the names of students whose score equals the highest score.', 'SELECT Name FROM Student WHERE Score = (/* TODO */);') },
    { title: 'EXISTS, correlated and derived-table subqueries',
      objectives: ['Test for existence with EXISTS / NOT EXISTS', 'Explain a correlated subquery', 'Join to a derived table'],
      theory: ['A correlated subquery refers to the outer row (`e.StudentId = s.StudentId`) and is evaluated per outer row.', '`EXISTS` is true when the subquery returns any row; `NOT EXISTS` finds rows with no match and is safe with NULLs.', 'A subquery in FROM is a derived table and must have an alias.'],
      examples: [
        ex('Students with no enrolment', 'SELECT Name FROM Student s WHERE NOT EXISTS (SELECT 1 FROM Enrol e WHERE e.StudentId = s.StudentId);', [['Name'], ['Esha']]),
        ex('Courses per student via a derived table', 'SELECT s.Name, t.Courses FROM Student s JOIN (SELECT StudentId, COUNT(*) AS Courses FROM Enrol GROUP BY StudentId) t ON t.StudentId = s.StudentId ORDER BY s.Name;', [['Name', 'Courses'], ['Asha', 2], ['Ben', 1], ['Cara', 1], ['Dev', 1]])],
      practice: pr('Return Titles of courses that have at least one enrolment with Grade below 65, using EXISTS.', 'SELECT Title FROM Course c WHERE EXISTS (/* TODO */);') }] },

  { topic: 'Defining and Changing Data', lessons: [
    { title: 'CREATE, ALTER and DROP TABLE',
      objectives: ['Create a table with typed columns', 'Add a column with ALTER TABLE', 'Remove a table with DROP TABLE'],
      theory: ['DDL (data definition language) defines structure: CREATE, ALTER, DROP.', 'Common types: INT, VARCHAR(n), DECIMAL(p, s), DATE, BIT.', '`ALTER TABLE t ADD col type;` adds a column; existing rows get NULL unless a DEFAULT is given.', '`DROP TABLE t;` deletes the table and all its rows; it cannot be undone outside a transaction.'],
      examples: [
        ex('Create and fill', "CREATE TABLE Book (BookId INT PRIMARY KEY, Title VARCHAR(40) NOT NULL);\nINSERT INTO Book VALUES (1, 'SQL Basics');\nSELECT BookId, Title FROM Book;", [['BookId', 'Title'], [1, 'SQL Basics']], ''),
        ex('Add a column', "CREATE TABLE Book (BookId INT PRIMARY KEY, Title VARCHAR(40));\nALTER TABLE Book ADD Price INT;\nINSERT INTO Book VALUES (1, 'SQL Basics', 250);\nSELECT BookId, Title, Price FROM Book;", [['BookId', 'Title', 'Price'], [1, 'SQL Basics', 250]], '')],
      practice: pr('Create a table Room(RoomId INT PRIMARY KEY, Name VARCHAR(20)), insert one row and select it.', 'CREATE TABLE Room (/* TODO */);\n/* TODO insert and select */', '') },
    { title: 'INSERT, UPDATE and DELETE',
      objectives: ['Add rows with INSERT', 'Change rows with UPDATE ... WHERE', 'Remove rows with DELETE ... WHERE'],
      theory: ['DML (data manipulation language) changes rows: INSERT, UPDATE, DELETE.', 'Always give UPDATE and DELETE a WHERE clause; without one every row is changed.', 'List the target columns in INSERT so the statement survives later column changes.'],
      examples: [
        ex('UPDATE with WHERE', 'UPDATE Student SET Score = Score + 5 WHERE DeptId = 2;\nSELECT Name, Score FROM Student WHERE DeptId = 2 ORDER BY Name;', [['Name', 'Score'], ['Cara', 90], ['Dev', 69]]),
        ex('DELETE then INSERT', 'DELETE FROM Enrol WHERE Grade < 70;\nINSERT INTO Enrol (StudentId, CourseId, Grade) VALUES (5, 3, 82);\nSELECT COUNT(*) AS EnrolRows FROM Enrol;', [['EnrolRows'], [5]])],
      practice: pr('Set the Credits of every course with Credits 3 to 4, then select Title and Credits ordered by Title.', 'UPDATE Course SET /* TODO */ WHERE /* TODO */;\nSELECT Title, Credits FROM Course ORDER BY Title;') }] },

  { topic: 'Constraints and Integrity', lessons: [
    { title: 'PRIMARY KEY, UNIQUE, NOT NULL, DEFAULT and CHECK',
      objectives: ['Declare column constraints in CREATE TABLE', 'Explain what each constraint prevents'],
      theory: ['NOT NULL forbids missing values; PRIMARY KEY = unique + not null; UNIQUE forbids duplicates (SQL Server allows one NULL).', 'DEFAULT supplies a value when the INSERT omits the column.', '`CHECK (cond)` rejects rows where the condition is false, e.g. `Price > 0`.', 'A violating INSERT or UPDATE fails with an error and changes nothing.'],
      examples: [
        ex('Defaults fill omitted columns', "CREATE TABLE Account (AccId INT PRIMARY KEY, Owner VARCHAR(30) NOT NULL, Email VARCHAR(40) UNIQUE, Balance INT NOT NULL DEFAULT 0 CHECK (Balance >= 0));\nINSERT INTO Account (AccId, Owner, Email) VALUES (1, 'Asha', 'a@x.com');\nSELECT AccId, Owner, Balance FROM Account;", [['AccId', 'Owner', 'Balance'], [1, 'Asha', 0]], ''),
        ex('CHECK accepts valid rows', 'CREATE TABLE Product (Id INT PRIMARY KEY, Price INT NOT NULL CHECK (Price > 0), Stock INT DEFAULT 10);\nINSERT INTO Product (Id, Price) VALUES (1, 100), (2, 250);\nSELECT Id, Price, Stock FROM Product ORDER BY Id;', [['Id', 'Price', 'Stock'], [1, 100, 10], [2, 250, 10]], '')],
      practice: pr('Create Staff(StaffId INT PRIMARY KEY, Name VARCHAR(30) NOT NULL, Age INT CHECK (Age >= 18)), insert two valid rows and select them.', 'CREATE TABLE Staff (/* TODO */);\n/* TODO */', '') },
    { title: 'FOREIGN KEY and referential actions',
      objectives: ['Declare a foreign key between two tables', 'Use ON DELETE CASCADE'],
      theory: ['`REFERENCES Parent(key)` makes the database reject a child row whose parent does not exist.', 'Deleting a parent row that still has children fails unless an action is defined.', '`ON DELETE CASCADE` deletes the children automatically; `ON DELETE SET NULL` keeps them with a NULL link.', 'Create the parent table first.'],
      examples: [
        ex('Child references parent', "CREATE TABLE Author (AuthorId INT PRIMARY KEY, Name VARCHAR(30));\nCREATE TABLE Book (BookId INT PRIMARY KEY, Title VARCHAR(40), AuthorId INT FOREIGN KEY REFERENCES Author(AuthorId));\nINSERT INTO Author VALUES (1, 'Codd');\nINSERT INTO Book VALUES (10, 'Relational Model', 1);\nSELECT b.Title, a.Name FROM Book b JOIN Author a ON a.AuthorId = b.AuthorId;", [['Title', 'Name'], ['Relational Model', 'Codd']], ''),
        ex('ON DELETE CASCADE', "CREATE TABLE Author (AuthorId INT PRIMARY KEY, Name VARCHAR(30));\nCREATE TABLE Book (BookId INT PRIMARY KEY, Title VARCHAR(40), AuthorId INT REFERENCES Author(AuthorId) ON DELETE CASCADE);\nINSERT INTO Author VALUES (1, 'Codd'), (2, 'Date');\nINSERT INTO Book VALUES (10, 'A', 1), (11, 'B', 1), (12, 'C', 2);\nDELETE FROM Author WHERE AuthorId = 1;\nSELECT COUNT(*) AS BooksLeft FROM Book;", [['BooksLeft'], [1]], '')],
      practice: pr('Create Team(TeamId INT PRIMARY KEY) and Player(PlayerId INT PRIMARY KEY, TeamId INT REFERENCES Team(TeamId)), insert one team and two players, then count players per team.', 'CREATE TABLE Team (/* TODO */);\nCREATE TABLE Player (/* TODO */);\n/* TODO */', '') }] },

  { topic: 'Transactions', lessons: [
    { title: 'Transactions and ACID',
      objectives: ['Define a transaction and the four ACID properties', 'Explain why a transfer must be all-or-nothing'],
      theory: ['A transaction is a group of statements that succeed or fail as one unit.', 'ACID: Atomicity (all or nothing), Consistency (constraints hold before and after), Isolation (concurrent work does not interfere), Durability (committed data survives a crash).', 'In T-SQL: `BEGIN TRANSACTION; ... COMMIT;` keeps the changes, `ROLLBACK;` undoes them. The practice sandbox blocks these keywords (it wraps every run in its own rolled-back transaction), so they are shown here but not runnable.', 'A single statement is already atomic: the examples below move money with ONE UPDATE so both rows change together, and the CHECK constraint keeps balances valid.'],
      examples: [
        ex('Atomic transfer in one statement', TRANSFER + '\nSELECT AccId, Bal FROM Acct ORDER BY AccId;', [['AccId', 'Bal'], [1, 300], [2, 500]], ACCT),
        ex('Consistency: the total is unchanged', TRANSFER + '\nSELECT SUM(Bal) AS Total FROM Acct;', [['Total'], [800]], ACCT)],
      practice: pr('Move 100 from account 2 to account 1 with a single UPDATE, then select AccId and Bal ordered by AccId.', 'UPDATE Acct SET Bal = /* TODO CASE */ WHERE AccId IN (1, 2);\nSELECT AccId, Bal FROM Acct ORDER BY AccId;', ACCT) },
    { title: 'Isolation, locking and deadlocks',
      objectives: ['Name the concurrency problems isolation levels address', 'Describe locks and deadlocks'],
      theory: ['Without isolation, concurrent transactions can cause a dirty read (seeing uncommitted data), a non-repeatable read, or a phantom row.', 'Isolation levels from weakest to strongest: READ UNCOMMITTED, READ COMMITTED (SQL Server default), REPEATABLE READ, SERIALIZABLE; SNAPSHOT uses row versions instead of read locks.', 'Writers take locks; a deadlock is two transactions each waiting for a lock the other holds. The server picks a victim and rolls it back, so applications should retry.', 'Reduce risk: keep transactions short and touch tables in the same order everywhere. `SET TRANSACTION ISOLATION LEVEL` is blocked in the sandbox, so the examples show the consistent state a reader should observe.'],
      examples: [
        ex('A consistent snapshot', 'SELECT COUNT(*) AS Accounts, SUM(Bal) AS Total FROM Acct;', [['Accounts', 'Total'], [2, 800]], ACCT),
        ex('Multi-row insert is one unit', 'INSERT INTO Acct VALUES (3, 0), (4, 50);\nSELECT COUNT(*) AS Accounts, SUM(Bal) AS Total FROM Acct;', [['Accounts', 'Total'], [4, 850]], ACCT)],
      practice: pr('Insert accounts 3 and 4 with balances 100 and 200 in one INSERT, then return the number of accounts and the total balance.', 'INSERT INTO Acct VALUES /* TODO */;\nSELECT /* TODO */ FROM Acct;', ACCT) }] },
];

const fence = (code) => '```sql\n' + code.replace(/\n$/, '') + '\n```';
const table = (rows) => '```text\n' + rows.map((r) => r.join(' | ')).join('\n') + '\n```';

export function renderLessonBody(lesson) {
  const parts = [`# ${lesson.title}`, '## Objectives', lesson.objectives.map((o) => `- ${o}`).join('\n'), '## Theory', lesson.theory.map((t) => `- ${t}`).join('\n'), '## Worked examples'];
  lesson.examples.forEach((e, i) => {
    parts.push(`### Example ${i + 1}: ${e.title}`);
    if (e.setup) parts.push('Setup:', fence(e.setup));
    parts.push('Query:', fence(e.code), 'Expected result:', table(e.expected));
  });
  parts.push('## Practice', lesson.practice.task);
  if (lesson.practice.setup) parts.push('Setup:', fence(lesson.practice.setup));
  parts.push('Starter code:', fence(lesson.practice.starter));
  return parts.join('\n\n');
}
