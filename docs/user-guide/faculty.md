# Faculty guide

This guide covers the Faculty role in Synora. It describes what the screens do today.

Faculty can work only on subjects that an administrator has assigned to them, for a batch. Synora checks this on the server. Hidden buttons are not the only protection.

## 1. Sign in

1. Open the login page.
2. Enter your institute email and password.
3. Select **Sign in**.

After sign-in you land on the **Manage** page. Select **Synora** at the top left to return to it.

## 2. Find your subjects

The **Manage** page lists your subjects under **Subjects**.

- Select a subject to see its topics.
- If the page shows "No subjects yet", an administrator has not assigned you a subject.

From **Manage** you can also open:

- **Grading queue** for submissions that need a manual grade,
- **Analytics** for batch results.

### Topics

On the subject page you can:

- add a topic: type a **New topic title** and select **Add topic**,
- select **Rename** to change a topic title,
- select **Publish** or **Archive** on a topic.

### Lessons

1. Select **lessons** on a topic.
2. Select **New lesson**, or **Edit** on an existing one.
3. Fill in **Title**, **Objectives** and **Content** (Markdown, code in ``` blocks).
4. Choose the **Status**. Students see only **Published** lessons.
5. Select **Save lesson**.

After a lesson is saved you can add images, videos and links (YouTube videos play inside the lesson, and a YouTube address on its own line in **Content** does too): choose the **Type**, enter a title and an address, and select **Add resource**. Each resource has **Edit** and **Delete**; deleting cannot be undone.

## 3. Create and publish activities

Activities belong to a topic. Open a subject, then a topic, then **Activities**.

### Create an activity

1. Select **New activity**.
2. Choose the type, a title and the instructions.
3. Set whether the activity is graded and its max score.
4. Save. The new activity starts as **Draft**.

Activity types are Practice, Quiz, Coding, SQL and Assignment. Practice activities are not graded. Anything you type in **Hint** is shown to students, so do not use it for private notes.

### Edit a draft

- Only **Draft** activities can be edited. The page shows "Only Draft activities can be edited."

### Quiz questions

1. Open a quiz activity and find **Questions**.
2. Add a question with **Add question**. Each question needs text and points.
3. Add options with **Add option**. Mark exactly one option as correct.
4. Select **Save questions**. Saving replaces the full list.

The quiz max score is the sum of the question points.

### Coding test cases

1. Open a coding activity and find **Test cases**.
2. Add each case with an input and an expected output. Use **Add test case**. Students never see hidden cases.
3. Select **Save test cases**. Saving replaces the full list.

### SQL task spec

1. Open a SQL activity and find **SQL task spec**.
2. Write the **Setup script**. The system allows only certain statements.
3. Enter the expected result.
4. Select **Save SQL spec**.

### Publish or archive

1. Open the activity.
2. Select **Publish**. The server checks the setup for the activity type first.
3. A failed check shows "Cannot publish: <reason>".
4. To remove an activity from students, select **Archive**.

A published activity can go back to draft with **Back to draft** while no student has submitted or saved a draft; otherwise it can only be archived. Archived activities cannot be changed.

The API has no due date field, so Synora stores no due date.

## 4. Grade submissions

1. Open **Grading queue** from **Manage**. It lists submissions that need a grade.
2. Select a submission to open it.
3. Read the **Submitted content**.
4. Enter a **score**.
5. Add **Feedback** if you want. It can be up to 8000 characters.
6. Save the grade.

Quiz, coding and SQL submissions are graded by the system. Assignment submissions wait for you. You can also open **Submissions** for one activity to see every attempt.

Coding attempts show students only a passed and total count. Per-case results are not shown to students.

## 5. View batch analytics

1. Open **Analytics** from **Manage**.
2. Select a batch. Only batches assigned to you are listed.
3. The table lists each published topic in your subjects with:
   - the **Average score** of the batch on that topic,
   - the number of **Submissions** from the batch.

If the batch is not found, the page shows "Batch not found".

Select **Back to Manage** to return.

**Student results**, under a batch, lists how each student in it is doing. **Practice runs** counts how often each student ran code in your subjects; the code itself is not stored.

## 6. Limits

- You cannot create or change users, batches or assignments. Those are administrator tasks.
