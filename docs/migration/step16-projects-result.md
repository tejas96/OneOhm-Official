# Step 16 — projects and tasks: practice result (2026-12-09)

Script: `tooling/legacy-import/src/05-projects.ts` (+ `project-steps.ts`, `project-write.ts`,
`project-people.ts`, `project-facts.ts`, `project-notes.ts`, `project-requests.ts`,
`project-checks.ts`, `project-archive.ts`). Target: practice DB `projects` = fresh copy after
Steps 12–15, app branch `feat/project-import-facts` (PR #19). Switch day for the run: 2026-12-09.
Owner answers: `step16-projects-gap-register.md`.

| Old table | Old | Moved | Skipped | Failed |
|---|---|---|---|---|
| projects | 383 | 375 | 8 | 0 |
| project_tasks | 15,779 | 8,087 | 7,692 | 0 |
| project_team_members | 1,744 | 1,292 | 452 | 0 |
| workflow_steps | 50 | 0 | 50 (archived) | 0 |
| project_chat_messages | 7 | 0 | 7 (archived) | 0 |
| DISCOM change requests in sites | 50 | 50 | 0 | 0 |

Checks old → new: projects 375 → 375 · active 366 → 366 · completed 8 → 8 · cancelled 1 → 1 ·
projects without a manager 0 · projects without their accepted quotation 0. No `outbox` rows
(nothing sent). Run 5 times; runs 2+ change nothing; `--undo` then a new run gives the same result.

Skipped: 8 cancelled projects whose quote was voided (Q1) with their 314 tasks and 36 team rows ·
1,418 deleted old tasks · 5,960 live old tasks with no matching new task (they are in the
project's "Old app steps" history note, Q3/Q15) · 283 team rows of people not active in the new
app · 133 removed team rows. All kept in the archive file (`reports/archive/projects-*.json`,
git-ignored), with every task's old history log, priorities and team role names (Q7).

## How old projects look in the new app
- New numbers `OH-2026-001` … `OH-2026-375`, in old-number order (Q4). The old number is in the
  first history line ("Moved from the old app. Old number PRJ-ONEOHM_EPC-2026-0013 …").
- 8,944 tasks from the new task list (19–27 per project):
  - 3,777 done on their old date (matching old step done), with the old person on them.
  - 1,875 done because a later task was done (Q9), dated by that later task.
  - 27 closed on import: open tasks of the cancelled project (25) and of one completed
    project (2), so nobody is reminded of them. Their note says so.
  - 3,265 open: ready 667 · waiting on earlier tasks 2,590 · in progress 7 · waiting 1.
    Due dates count from switch day (10 Dec 2026 – 18 Feb 2027); the old due date is in the
    task note (Q8). 0 overdue on day one.
- Open task owner (Q10): the old person when active with the role, else a team member with the
  role. 1,045 open tasks have nobody yet — mostly crew work (`ic_partner`, 438: the old app had
  no contractor) and liaisoning (470). Managers give these out.
- Stage is worked out from open tasks: installation 130 · survey 99 · net metering 98 ·
  subsidy 17 · design 12 · commissioning 9 · material 1 (active projects).
- Manager: A.B. Jamdade on 365 projects; the 10 active old managers kept (Q13).
- Loan: 86 projects (site said loan, or loan steps existed). Bank on 5; amount empty (Q12).
- Target finish: old end date, else start + 4 weeks (Q11). Budget locked where the survey is done.
- Report facts: what the new app sets at creation, then the old app's own values (old wins).
  199 of the 7 new fact kinds (Q14). Dates like "11 April 2026" or "23-May-2026" become 2026-04-11.
- History: "Moved from the old app" line, then "Old app steps (N)" with every old step, done or
  not, date and person (Q15). DISCOM change requests: a note on the project (23) or on the
  site's lead (27), with what was asked and "Raise a change request in DISCOM if it is still
  needed" (Q6).
- 7 accepted quotations stay "Accepted, no project yet" (they had no old project).

## Live QA (2026-12-09, practice app web + field)
- Projects list: 366 live projects, numbers, place, manager, stage.
- Loan project OH-2026-013: header, stage bar, 21/27 done, tasks by stage with done dates and
  people, Activity history, Reports → Recorded details with old facts.
- Start on an imported task works; Complete asks for the document as the task requires.
- Project with an old change request and old facts (OH-2026-273): note and facts show.
- Cancelled project OH-2026-118: status Cancelled, no open work.
- Field app (Expo web) as a staff member: Today shows imported tasks, 0 overdue; a task opens
  with its stage, due date and what it blocks.
- **Found and fixed (script):** done tasks showed "Unassigned" → they now show the old person.
- **Found and fixed (PR #19):** the Activity list ran the "Old app steps" lines together → it now
  keeps line breaks. Steps are listed in the old app's order with readable dates.
- **Found and fixed (script):** the cancelled project kept 25 open tasks → closed on import.

## For the owner / team
- 1,045 open tasks need a person, mostly crew and liaisoning work.
- One staff member gets ~500 open tasks (she was the old assignee); managers may spread them.
- Facts copied from old data as typed: e.g. 49 projects have earthing details "1,2,3".
- Old product names already include the brand, so some facts read "Sungrow Sungrow 8KW" (same as
  the app does for new projects; catalog clean-up item).
- Payment plans come in the Finance step (Q5); until then the Payments tab is empty.
- On switch day the script runs once with `SWITCH_DAY` set to that day.

## Owner approval
Approved by the owner on 2026-12-09. Step 16 is done on practice; production runs it on switch day.
