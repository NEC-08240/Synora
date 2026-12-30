# Administrator guide

This guide covers the Administrator role in Synora. It describes what the screens do today.

## What an administrator can do

- Create and manage user accounts.
- Create and archive batches.
- Assign faculty to a subject and a batch.
- View batch analytics and the grading queue.

## What an administrator cannot do

Synora enforces these limits on the server:

- Administrators cannot author activities. The API returns "Only faculty can author activities."
- Administrators cannot grade submissions. The API returns "Only faculty can grade submissions."

The subject links on the Manage page open the topic, lesson and activity screens as read-only. Use a faculty account for authoring.

## Platform usage and subjects

- **Platform usage and health** (the **Platform** link) shows counts of users, batches and recent activity, including practice runs, and whether the database, code runner and tutor are available. **Print report** prints it.
- **Subjects** are managed on the **Manage** page. Choose **New subject** to add one, or pick a subject to rename, **Archive** or **Restore** it. Archiving hides it from students and stops submissions; records are kept. The practice editor language follows the title (C, C++, DBMS/SQL). After adding a subject, assign a faculty member under **Assignments**.

## 1. Sign in

1. Open the login page.
2. Enter your email and password.
3. Select **Sign in**.

You land on the **Manage** page. It links to **Users**, **Batches**, **Assignments**, **Grading queue** and **Analytics**.

## 2. Manage users

Open **Users** from the Manage page. Use **Search users** to find someone by name, email or role.

### Add a user

1. Under **Add user**, enter the name and email.
2. Enter a password.
3. Choose the role: Student, Faculty or Administrator.
4. For a Student, choose a batch. Leave it empty for other roles.
5. Select **Create user**.

Each email must be unique. A duplicate email is refused.

### Change a status

Each user has a status: **Active**, **Suspended** or **Archived**. Only an active user can sign in. A user who is not active sees "Account is not active".

Use the button in the **Action** column of the user row (for example **Deactivate**) to change it. Suspended and Archived users cannot sign in.

**Edit user** changes a name, batch, password or role. The role can change only while the account has no coursework, allocations or authored content, and you cannot change your own role or deactivate your own account. Deactivating and other destructive actions ask you to confirm first.

## 3. Manage batches

Open **Batches** from the Manage page.

1. Under **Create batch**, enter the batch name and the academic year (like 2026 or 2026-27).
2. Select **Create batch**.
3. Use the button in the **Action** column of a batch row (for example **Archive**) to change its status.

## 4. Assign faculty

Open **Assignments** from the Manage page.

1. Under **Assign faculty to a subject and batch**, choose the batch, the subject and the faculty member.
2. Select **Assign**.
3. To remove an assignment, select **Remove** on its row.

Faculty see only their own assignments.

## 5. Review analytics and grading

- **Analytics** shows topic results for each batch.
- **Grading queue** lists submissions waiting for a manual grade. You can open them, but you cannot grade them.

## 6. Routine checks

- Archive a batch at the end of its year instead of deleting data. Synora has no delete screen for batches.
- Do not put real student data into the demo accounts or the demo database.
