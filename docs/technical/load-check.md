# Load check (2026-12-28)

36 simulated students at once, on the development laptop (7.4 GB RAM, about 1.7 GB free), API, SQL Server and the code runner all local. They share 9 accounts. Each loads the app, the subject list, nine topic activity lists, one lesson, one C run and one SQL run.

| Step | Results | Median | Slowest |
|---|---|---|---|
| App page | 36 ok | 63 ms | 76 ms |
| Subjects | 36 ok | 392 ms | 555 ms |
| Topic activity lists | 288 ok, 36 not found (the script asks for one topic that does not exist) | 1311 ms | 1360 ms |
| Lesson | 36 ok | 344 ms | 815 ms |
| Run C | 18 ok, 18 refused "too many requests" | 810 ms | 4507 ms |
| Run SQL | 36 ok | 245 ms | 873 ms |

The refusals are the per-user limit on running code: four students share each account here. Memory per process was not recorded, and the earlier plan's 2 GB test box was not used (the project is now hosted on the laptop).
