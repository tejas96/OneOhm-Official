# Knowledge Centre Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One place in OneOhm where staff learn to use every screen, with written guides, files and short videos.

**Architecture:** A new `knowledge` module in the API holds guides, files, reads and requests in its own tables. Files go to the existing object storage. The web app gets a `/knowledge` section, and a Help button that shows the guides of the open screen. Videos are normal knowledge files that a guide can carry at its top.

**Tech Stack:** NestJS, ts-rest + zod, Drizzle (Postgres 17), RustFS, Next.js App Router, next-intl, `@dnd-kit/core`, vitest, Biome, ffmpeg (videos, on the Mac only).

**Spec:** the approved design, "Knowledge Centre — UX design": https://claude.ai/artifact/Tn8W9gnKhU6xRE6wEHfnKL (boards `Main`, `Guide`, `Department`, `Editor`, `Help`). The section "Decisions" below adds what the design leaves open. Where they differ, "Decisions" wins.

## The road, in 5 stages

| Stage | What people get | Ships as |
|---|---|---|
| A. Base (Tasks 1–4) | Nothing visible. Tables, permission, API. | PR 1 |
| B. Screens (Tasks 5–7) | Home, department, guide and editor pages. Menu item stays hidden. | PR 2 |
| C. Help and search (Tasks 8–9) | Help button on each screen, guides in global search. Menu item goes live. | PR 3 |
| D. Guides and videos (Tasks 10–11) | 12 first guides, then 12 videos, one by one. | Content, saved through the app |
| E. Phone app | Reading guides in the field app. | Not in this plan. Own plan after stage D. |

A merge to `main` deploys to live. So each PR needs the owner's yes before its merge. The owner sleeps during the build, so the three branches are stacked: PR 2 starts from PR 1, and PR 3 from PR 2. They merge in that order.

## Decisions

1. **Who reads:** every signed-in person of kind `staff`. Partners, resellers and customers get 403. **Who writes:** people with the new permission `knowledge.manage`.
2. **Permission on live:** the seed never changes roles that exist. So the migration must give `knowledge.manage` to each staff role that holds `settings.manage`, and to `super_admin`.
3. **Departments** are fixed: `sales`, `projects`, `discom`, `service`, `finance`, `inventory`, `team_hr`, `using_oneohm`.
4. **Topic chips** on the department page are the guides' "Show as help on screen" values. There is no separate topic field.
5. **Guide states:** `draft`, `published`, `archived`. A published guide that is edited changes at once on "Save changes". There is no second hidden draft of a published guide. Nothing is hard-deleted.
6. **Publish rule:** title, department, summary and at least 2 steps, each with a title. The server checks it, not only the screen.
7. **"Only some roles":** `role_keys` on the guide. Empty means all staff. Managers always see all.
8. **File access:** a reader opens a file when it was added on its own ("Upload file") and its `role_keys` fit, or when a published guide the reader may see uses it. A file of a draft is not visible to readers.
9. **Files:** PDF, Word, Excel, PowerPoint, JPEG, PNG, WebP, MP4, MOV, WebM, up to 100 MB each. HEIC is refused, because Chrome cannot show it. PowerPoint detection is new. It must not change what WhatsApp or other screens accept.
10. **Preview:** PDF opens in the browser's own viewer, as in the documents gallery (fetch, then blob URL). This replaces the design's "1 / 4" page buttons. Word, Excel and PowerPoint only download.
11. **Reads:** one read per person, guide and day. "Most read" counts the last 30 days.
12. **Progress:** "Mark done" is saved per person, by step id, so an edit of the guide does not move the ticks.
13. **Start here:** up to 3 pinned guides. First the ones of the person's own department, then `using_oneohm`. A manager pins a guide in the editor.
14. **Request a guide:** saves the text and alerts every `knowledge.manage` holder. The alert has no subject; the web maps its kind to `/knowledge?tab=requests`. Old phone apps stay safe.
15. **Video on a guide:** one optional `video_file_id`. The player shows above the steps. Extra videos are normal attached files.
16. **Look:** use the app's own design system (`PageHeader`, `Card`, `SegmentedControl`, `Sheet`, `EmptyState`) and dark mode. The artifact gives layout and words, not CSS.

## Global Constraints

- Work in `/Volumes/works-space/oneohm-official/OneOhm-Official`. Make no new worktree without the owner's yes. Branch from `origin/main`.
- Three files there hold uncommitted work that is not ours: `docs/DEPLOYMENT.md`, `infrastructure/docker/compose.yaml`, `infrastructure/scripts/backup-nightly.sh`. Two untracked paths too: `docs/superpowers/mockups/` and `docs/superpowers/specs/2026-12-17-web-design-system-design.md`. Never commit, stash or reset them. Always `git add` exact paths.
- The repo is public. No customer names, phones, prices or private screenshots in the repo.
- Never use live, or the `oneohm-postgres` data, to test writes. Use `pnpm test:acceptance` (its own database) and the `api-safe` launch entry (WhatsApp and Razorpay off).
- Source files: 250 lines or fewer. Run `pnpm check:file-size` and add no new file to its list.
- **"Full checks"** means: `pnpm lint && pnpm typecheck && pnpm test; pnpm check:file-size`.
- After a change in `packages/*`, run `pnpm turbo run build --filter=@oneohm/api...` before tests in `apps/*`.
- Screen words go in `apps/web/messages/en-IN/knowledge.json`, in short, plain English.
- Commits end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Review Focus

1. **A restricted Finance guide leaks** through search, counts, a file link or the Help panel. Test: Task 3, `a hidden guide is hidden everywhere`.
2. **Two managers edit the same guide.** The second save must get a clear "someone changed this", not overwrite. Test: Task 3, `refuses a stale save`.
3. **The connection drops during a 90 MB video upload.** The form keeps its text and offers Retry. Test: Task 7, `a failed upload keeps the draft and can retry`.
4. **The permission is missing on live**, because roles are seeded only once. Test: Task 2, `the migration gives managers the permission`.
5. **A video does not seek or play on an iPhone.** The file route must answer a byte range with 206. Test: Task 4, `sends one part of a video`.

## Files

| File | Job |
|---|---|
| `packages/domain/src/knowledge/{index,departments,publish-check,file-types}.ts` (new) | Departments, screens, publish rule, allowed files |
| `packages/domain/src/documents/file-type.ts` | Detect PowerPoint |
| `packages/database/src/schema/knowledge.schema.ts` + next migration (new) | 6 tables, permission grant |
| `packages/api-contracts/src/{schemas/knowledge.schema,contracts/knowledge.contract}.ts` (new) | The API shape |
| `apps/api/src/modules/knowledge/` (new) | `guide-read.ts`, `guide-write.ts`, `guide-access.ts`, `home.read.ts`, `files.ts`, `requests.ts`, 2 controllers, module |
| `infrastructure/docker/Caddyfile` | 110 MB for the knowledge upload path only |
| `apps/web/src/app/(app)/knowledge/…` (new) | Routes: home, `[department]`, `guides/[id]`, `guides/[id]/edit`, `guides/new` |
| `apps/web/src/features/knowledge/` (new) | Screens, editor, help panel |
| `tooling/knowledge/` (new) | Guide texts, loader, video script |

## Edge cases (each one is covered by a test or a QA check)

| Case | What must happen | Task |
|---|---|---|
| Title over 120, summary over 300, step text over 2,000 letters, over 30 steps, over 20 files | 400 with the field name; the screen stops it first | 3, 7 |
| A role key, picture, video or file id that does not exist, or is archived | 400, nothing is saved | 3 |
| A published guide is edited down to 1 step | 400, the live guide stays | 3 |
| An archived guide is opened by an old link | Reader: "not found" page. Manager: sees it, can restore it to draft | 3, 6 |
| A guide for a role that is later archived | Only managers see it; the editor shows the role's name | 3, 7 |
| Hindi or Marathi in titles, steps, file names and search | Works; a download keeps its name | 3, 4 |
| A read near midnight | The day is the Indian day, not UTC | 3 |
| The writer or uploader left the company | The guide stays; no name shows | 3 |
| Same person asks for a guide many times | At most 5 open requests per person, then 429 | 3 |
| Text with HTML or a script in it | Shows as plain text | 6 |
| Save or Publish pressed twice | One guide, one change | 7 |
| The sign-in ends while typing or uploading | The "session ended" dialog; the typing stays | 7 |
| The file type is refused, or the file is too big | Clear words, no Retry button | 7 |
| An empty Knowledge Centre, a department with nothing, a search with no result | Helpful empty states | 5 |
| A guide's "Open <screen>" for a person without that right | The button does not show | 6 |
| A partner opens `/knowledge` by its address | "Blocked" page | 5 |
| Phone width 390 px, dark mode, keyboard only | All screens work | 5-8 |
| A video on a slow connection | Plays while it loads; seek works (206) | 4, 6 |
| An installed old phone app, an open old browser tab | Keep working | 9 |

---

## Stage A — Base (PR 1, branch `feat/knowledge-base`)

### Task 1: Rules in the domain package

**Files:** Create `packages/domain/src/knowledge/*` with tests beside them. Modify `packages/domain/src/index.ts`, `identity/capabilities.ts`, `documents/file-type.ts`, `apps/web/messages/en-IN/settings.json`, `apps/web/src/features/settings/roles/capability-areas.ts`.

**Interfaces — Produces:**
```ts
KNOWLEDGE_DEPARTMENTS: readonly ['sales','projects','discom','service','finance','inventory','team_hr','using_oneohm']
type KnowledgeDepartment
KNOWLEDGE_SCREENS: readonly ['today','rewards','visits','live','commandCenter','marketing','leads','quotations','customers','projects','discom','contractors','service','finance','inventory','team','reports','settings']
type KnowledgeScreen
departmentsOfRoles(roleKeys: readonly string[]): KnowledgeDepartment[]
interface GuideDraft { title: string; department: KnowledgeDepartment | null; summary: string; steps: readonly { title: string }[] }
publishProblems(draft: GuideDraft): ('title' | 'department' | 'summary' | 'steps' | 'step_title')[]
KNOWLEDGE_FILE_TYPES: readonly DetectedFileType[]; KNOWLEDGE_PICTURE_TYPES: readonly DetectedFileType[]
MAX_KNOWLEDGE_BYTES = 100 * 1024 * 1024
```
Role map: `sales, marketing → sales`; `execution → projects`; `liaisoning, loan → discom`; `service → service`; `accounts → finance`; `store, procurement, dispatch → inventory`; `hr → team_hr`. Unknown roles give an empty list. `using_oneohm` is never in the result; the home adds it.

- [ ] Write failing tests:
```ts
expect(departmentsOfRoles(['sales', 'marketing'])).toEqual(['sales']);
expect(departmentsOfRoles(['my_own_role'])).toEqual([]);
expect(publishProblems({ title: ' ', department: null, summary: '', steps: [{ title: 'A' }] }))
  .toEqual(['title', 'department', 'summary', 'steps']);
expect(publishProblems({ title: 'T', department: 'sales', summary: 'S', steps: [{ title: 'A' }, { title: ' ' }] }))
  .toEqual(['step_title']);
// A zip with [Content_Types].xml and ppt/presentation.xml; build it like the docx case in file-type.test.ts.
expect(detectFileType(pptx)).toBe('application/vnd.openxmlformats-officedocument.presentationml.presentation');
expect(WHATSAPP_FILE_TYPES).not.toContain(PPTX_TYPE);
expect(KNOWLEDGE_FILE_TYPES).not.toContain('image/heic');
```
- [ ] Run `pnpm --filter @oneohm/domain test`. Expect FAIL.
- [ ] Implement. Add `'knowledge.manage'` to `CAPABILITIES` after `'documents.manage'`. Export `PPTX_TYPE`, add it to `DetectedFileType`, but not to `OFFICE_FILE_TYPES`. Add the `pptx` ending to `EXTENSION` in `apps/api/src/modules/documents/upload-file.ts`.
- [ ] In `settings.json`, add `capabilities.knowledge.manage` = "Write guides and upload knowledge files". In `apps/web/src/features/settings/roles/capability-areas.ts`, map `knowledge` to the area `documents`.
- [ ] Run the tests and `pnpm typecheck`. Expect PASS. Commit `feat(domain): knowledge centre rules`.

### Task 2: Tables and the permission grant

**Files:** Create `packages/database/src/schema/knowledge.schema.ts`. Modify `schema/index.ts`, `src/migration-journal.test.ts`. Generate the next migration (`0125_knowledge` today; check `origin/main` first).

**Interfaces — Produces** (`primaryId`, `createdAt`, `updatedAt`, `version` from `columns.ts`):

| Table | Columns |
|---|---|
| `knowledge_files` | id, storage_key, name, content_type, size_bytes, duration_seconds?, standalone bool, department?, role_keys text[] default `{}`, uploaded_by_user_id (set null), archived_at?, created_at |
| `knowledge_guides` | id, title, department?, screen?, summary, steps jsonb, before_start text[], video_file_id? → files, role_keys text[], pinned bool, status, version, created_by / updated_by (set null), published_at?, created_at, updated_at |
| `knowledge_guide_files` | guide_id (cascade), file_id, position; PK (guide_id, file_id) |
| `knowledge_reads` | guide_id, user_id (both cascade), day; PK of all three |
| `knowledge_progress` | guide_id, user_id (both cascade), done_step_ids text[], helpful bool?, updated_at; PK (guide_id, user_id) |
| `knowledge_requests` | id, text, asked_by_user_id (set null), done_at?, done_by_user_id?, created_at |

One step: `{ id: uuid string; title: string; body: string; pictureFileId: string | null; tip: string | null; warning: string | null }`.
Indexes: guides `(status, department)`, guides `(screen)`, reads `(day)`.

- [ ] Add the test `the migration gives managers the permission` to `migration-journal.test.ts`. It finds the tag that ends with `_knowledge` and expects its SQL to contain `'knowledge.manage'`. Run it. Expect FAIL.
- [ ] Write the schema. Run `pnpm --filter @oneohm/database db:generate --name knowledge`. Then add this by hand at the end of the SQL file:
```sql
INSERT INTO "role_capabilities" ("role_id", "capability")
SELECT r."id", 'knowledge.manage' FROM "roles" r
WHERE r."kind" = 'staff' AND (r."key" = 'super_admin' OR EXISTS (
  SELECT 1 FROM "role_capabilities" rc
  WHERE rc."role_id" = r."id" AND rc."capability" = 'settings.manage'))
ON CONFLICT DO NOTHING;
```
- [ ] Run `pnpm --filter @oneohm/database test`. Expect PASS. Commit `feat(database): knowledge centre tables`.

### Task 3: Guides API

**Files:** Create the schema and contract files, and in `apps/api/src/modules/knowledge/`: `guide-access.ts`, `guide-read.ts`, `guide-write.ts`, `home.read.ts`, `requests.ts`, `knowledge.controller.ts`, `knowledge.module.ts`. Modify `contracts/index.ts`, `feature-modules.ts`. Test: `apps/api/test/acceptance/scenarios/100-knowledge-guides.acceptance.ts`.

**Interfaces — Produces** (contract `knowledge`; all need kind `staff`; M = also `knowledge.manage`):

| Call | Route | Answer |
|---|---|---|
| `home` | GET `/knowledge` | `{ startHere: GuideCard[]; departments: { key, guides, files }[]; popular: GuideCard[]; recent: RecentItem[] }` |
| `guides` | GET `/knowledge/guides?q&department&screen&status&limit&offset` | `{ items: GuideCard[]; total }` (`status` other than published: M) |
| `guide` | GET `/knowledge/guides/:id` | `GuideDetail`; also saves today's read for a published guide |
| `createGuide` M | POST `/knowledge/guides` | 201 `GuideDetail`, always `draft` |
| `updateGuide` M | PUT `/knowledge/guides/:id` | `GuideDetail`; body has `version` |
| `setGuideStatus` M | POST `/knowledge/guides/:id/status` | `GuideDetail`; body `{ status, version }` |
| `saveProgress` | PUT `/knowledge/guides/:id/progress` | 204; body `{ doneStepIds?, helpful? }` |
| `requestGuide` | POST `/knowledge/requests` | 201 `{ id }`; body `{ text }`, 5 to 300 letters |
| `requests` M | GET `/knowledge/requests` | open requests, newest first |
| `closeRequest` M | POST `/knowledge/requests/:id/done` | 204 |

`GuideCard = { id, title, department, screen, summary, stepCount, readMinutes, hasVideo, reads, status, pinned, updatedAt }`.
`GuideDetail = GuideCard & { steps, beforeStart, video: KnowledgeFile | null, files: KnowledgeFile[], related: GuideCard[] (max 3, same screen, then same department), roleKeys, version, updatedByName, doneStepIds, helpful }`.
`KnowledgeFile = { id, name, contentType, sizeBytes, durationSeconds, department, createdAt, uploadedByName }`.
`readMinutes` = words / 200, rounded up, at least 1.
`guide-access.ts` produces `visibleGuides(actor: Actor): SQL`. Every read uses it: home, counts, list, detail, related.

- [ ] Write the failing scenario. Use `Session.admin()` and make a Sales and an Accounts person with the helpers in `test/acceptance/support`. Test names and key checks:
  - `a manager writes, publishes and a reader sees it`: the draft is 404 for Sales; publish; then 200 and it is in `guides`.
  - `refuses to publish one step`: 400 with the field `steps`.
  - `refuses a stale save`: two PUTs with `version: 1`; the second is 409 with code `stale`.
  - `a hidden guide is hidden everywhere`: `roleKeys: ['accounts']`; for Sales: detail 404, not in `guides`, `home` counts unchanged, not in `related`.
  - `a reader cannot write`: Sales gets 403 on POST, PUT, status and `requests`.
  - `a partner gets nothing`: an `ic_partner` gets 403 on `home`.
  - `counts one read a day`: open the guide 3 times; `reads` is 1.
  - `keeps ticks after an edit`: tick step 2, move it to place 1 by PUT; `doneStepIds` is unchanged.
  - `a request alerts the managers once`: admin has one `knowledge_requested` notification.
- [ ] Run `pnpm test:acceptance 100-knowledge`. Expect FAIL.
- [ ] Implement. Use `assertCan`, `recordAudit` on each write (`knowledge.guide_created`, `_updated`, `_published`, `_archived`), `matchWords` from `common/search-match.ts` on title, summary and the steps text, and `conflict('Someone else changed this guide. Reload and try again.', 'stale')`. Alerts: `notify` with kind `knowledge_requested`, no subject, dedupe key `knowledge_requested:<requestId>:<userId>`.
- [ ] Run the scenario again, then the full checks. Expect PASS. Commit `feat(api): knowledge guides`.

### Task 4: Files and videos API

**Files:** Create `knowledge/files.ts`, `knowledge/knowledge-files.controller.ts`. Move `byteRange` from `documents.controller.ts` to `apps/api/src/common/http/byte-range.ts` and use it in both. Modify `documents/upload-file.ts`, `infrastructure/docker/Caddyfile`. Test: `scenarios/101-knowledge-files.acceptance.ts`.

**Interfaces — Produces:**
- `uploadFile` M: POST `/knowledge/files`, multipart: `file`, `department?`, `standalone` (`'true' | 'false'`), `roleKeys?` (comma list), `durationSeconds?` → 201 `KnowledgeFile`
- `files`: GET `/knowledge/files?department&kind=file|video&q` → `(KnowledgeFile & { usedIn: { id, title }[] })[]`
- `fileContent`: GET `/knowledge/files/:id/content?disposition=inline|attachment` → 200 or 206
- `archiveFile` M: DELETE `/knowledge/files/:id` → 204; 409 `in_use` while a published guide uses it
- `checkFile(file, allowed?, label?, limitOf = uploadLimitOf)`: the new last parameter; all old calls stay as they are

- [ ] Write the failing scenario: `uploads a PDF and a reader opens it`; `a file of a draft is closed to readers` (404, then 200 after publish); `a file of a hidden guide is closed` (404 for Sales); `sends one part of a video` (`Range: bytes=0-99` → 206 and `Content-Range`); `refuses HEIC and a renamed .exe` (400); `refuses more than 100 MB` (413); `will not archive a file in use` (409).
- [ ] Run `pnpm test:acceptance 101-knowledge`. Expect FAIL.
- [ ] Implement. Storage key: `knowledge/<uuid>/<keyName>`. If the database insert fails, remove the stored file, as `campaign-media.ts` does. In the Caddyfile, add after the marketing block:
```
	# Knowledge centre videos may be up to 100 MB.
	request_body /api/v1/knowledge/files {
		max_size 110MB
	}
```
- [ ] Check the Caddyfile with the Caddy image that compose already uses: `caddy validate`. Run the scenario, the old document scenarios (`pnpm test:acceptance 12-documents`) and the full checks. Expect PASS. Commit `feat(api): knowledge files and videos`.
- [ ] Open PR 1. Wait for the owner's yes. After the deploy, check on live, read only, that Admin and Super Admin hold `knowledge.manage`.

---

## Stage B — Screens (PR 2, branch `feat/knowledge-screens`)

For each screen task: compare with its design board at 1440 px and 390 px, in light and dark. Use the keyboard only once. Show loading, empty and error states with `query-state.tsx`.

### Task 5: Home and department pages

**Files:** Create `features/knowledge/{visibility.ts, use-knowledge.ts, home-view.tsx, home-sections.tsx, department-view.tsx, file-preview.tsx, department-look.ts, request-guide-dialog.tsx, requests-list.tsx}`, the routes, `messages/en-IN/knowledge.json`. Modify `messages/en-IN/index.ts`, `features/shell/navigation.ts`, `use-navigation.ts`, `alert-href.ts`, `messages/en-IN/common.json`. Tests: `department-look.test.ts`, `alert-href.test.ts`.

**Interfaces — Produces:** `SHOW_KNOWLEDGE: boolean` (false until Task 9), `useCanWriteGuides(): boolean`, `knowledgeFileUrl(id, disposition)`, `fileBadge(contentType): { label: 'PDF' | 'DOC' | 'XLS' | 'PPT' | 'IMG' | 'MP4'; tone }`, query keys under `['knowledge', …]`.

- [ ] Failing tests: `fileBadge` gives the right label for each type in `KNOWLEDGE_FILE_TYPES`; the alert kind `knowledge_requested` leads to `/knowledge?tab=requests`; each `KNOWLEDGE_SCREENS` value is a `key` in `NAVIGATION`.
- [ ] Add the menu item `knowledge` (`BookOpen` icon, `/knowledge`) in the last group, above `settings`. Add `staffOnly?: boolean` to `NavItem` and check it with `user.kind === 'staff'`. Hide the item while `SHOW_KNOWLEDGE` is false; the address still works.
- [ ] Build the home: search box (`/` puts the cursor in it), Start here, 8 departments, Most read, Recently added, Request a guide. "New guide", "Upload file" and the requests tab show only to managers.
- [ ] Build the department page: tabs Guides / Files / Videos, screen chips, search, file preview with "Used in". Keep the tab and chip in the address, as `use-choice-param.ts` does.
- [ ] Full checks, look at the screens, commit `feat(web): knowledge home and departments`.

### Task 6: Guide page

**Files:** Create `features/knowledge/{guide-view.tsx, guide-steps.tsx, guide-side.tsx, guide-video.tsx, guide-feedback.tsx, progress.ts}`. Test: `progress.test.ts`.

**Interfaces — Produces:** `toggleStep(done: readonly string[], id: string): string[]`, `progressOf(steps, done): { done: number; total: number; percent: number }`.

- [ ] Failing tests: an id of a removed step is not counted; 2 of 6 gives 33 percent.
- [ ] Build it: breadcrumb, title, "Before you start", video, steps with picture, tip and warning, files, "Was this guide helpful?", progress, related guides, and "Open <screen>". Show "Open <screen>" only when the person may open that screen (`useAllowedNavigation`).
- [ ] "Mark done" changes at once and goes back if the save fails. "Copy link" copies the address.
- [ ] Full checks, look at the screen, play a local video and seek in it, commit `feat(web): knowledge guide page`.

### Task 7: Guide editor and upload

**Files:** Create `features/knowledge/editor/{editor-view.tsx, editor-details.tsx, steps-editor.tsx, step-card.tsx, files-editor.tsx, editor-side.tsx, guide-draft.ts, use-guide-draft.ts, use-knowledge-uploads.ts, upload-file-dialog.tsx}`. Modify `lib/api/upload.ts` (add `uploadKnowledgeFile(file, fields, onProgress)`). Tests: `guide-draft.test.ts`, `use-knowledge-uploads.test.ts`.

**Interfaces — Produces:** `emptyDraft()`, `draftOf(guide: GuideDetail)`, `moveStep(draft, from, to)`, `bodyOf(draft)`, `readyList(draft, uploading): { key: 'basics' | 'steps' | 'uploads'; ok: boolean }[]`.

- [ ] Failing tests: `moveStep` keeps step ids; `readyList` is not ready while a file uploads; `a failed upload keeps the draft and can retry`; `a save answered with stale keeps the typing`.
- [ ] Build it: title, department, screen, summary, before you start, steps (drag with `@dnd-kit/core`, and Up / Down buttons for the keyboard), picture, tip, warning, files, video, who can see it, pin, "Ready to publish?". Buttons: Preview, Save draft, Publish. On a published guide: "Save changes" and "Archive".
- [ ] A draft saves itself 3 seconds after the last change. A published guide never saves itself. Use `unsaved-guard.tsx` for "Leave without saving?".
- [ ] Read a video's length in the browser before its upload and send `durationSeconds`.
- [ ] Full checks. Then, in the local app: write a guide with 3 steps, one picture and one video; publish it; read it as a Sales person. Commit `feat(web): knowledge editor`. Open PR 2. Wait for the owner's yes.

---

## Stage C — Help and search (PR 3, branch `feat/knowledge-help`)

### Task 8: Help from any screen

**Files:** Create `features/knowledge/help/{help-button.tsx, help-sheet.tsx, screen-of-path.ts}`. Modify `features/shell/sidebar.tsx`, `mobile-top-bar.tsx`. Test: `screen-of-path.test.ts`.

**Interfaces — Produces:** `screenOfPath(pathname: string): KnowledgeScreen | null`.

- [ ] Failing tests: `/quotations/new` → `quotations`; `/command-center/tasks` → `commandCenter`; `/live` → `live`; `/knowledge` → `null`.
- [ ] Put one Help button in the shell: beside the alerts bell in the sidebar and in the phone top bar. Reason: one place covers all screens, and 19 page headers stay untouched. This differs from the design, which shows it in the page header.
- [ ] The sheet shows the guides of the screen, their files, a search box and "Open Knowledge centre". With no guide for the screen, it shows "No guide for this screen yet" and "Request a guide".
- [ ] A guide opens inside the sheet, so the person does not lose the form below it. "Open full page" opens a new tab.
- [ ] Full checks, commit `feat(web): help on every screen`.

### Task 9: Guides in global search, then switch on

**Files:** Create `apps/api/src/modules/search/search-knowledge.ts`. Modify `search.schema.ts` (`'guides'` last in `SEARCH_TYPES`), `search.controller.ts`, `search-scope.ts`, web `hit-entry.ts`, `messages/en-IN/common.json`, `features/knowledge/visibility.ts`. Tests: `search-scope.test.ts`, `hit-entry.test.ts`, scenario `100-knowledge-guides`.

- [ ] Failing tests: staff may search `guides`, a partner may not; a hit opens `/knowledge/guides/<id>`; Sales does not find the Accounts-only guide.
- [ ] Implement with `visibleGuides(actor)` from Task 3. The phone app sends its own list of types, so it does not change. Run its typecheck to prove that.
- [ ] Set `SHOW_KNOWLEDGE = true`. Full checks and all acceptance tests. Commit `feat: guides in search, knowledge centre on`. Open PR 3. Merge it only when Task 10's first guides are ready to load, so nobody opens an empty page.

---

## Stage D — Guides and videos

### Task 10: The first 12 guides

**Files:** Create `tooling/knowledge/guides/*.json`, `tooling/knowledge/load-guides.mjs`, `tooling/knowledge/README.md`.

| # | Guide | Department | Screen |
|---|---|---|---|
| 1 | Your first day: a tour of OneOhm | using_oneohm | today |
| 2 | Create a lead | sales | leads |
| 3 | Follow up a lead and book a site survey | sales | leads |
| 4 | Create a quotation | sales | quotations |
| 5 | Send a quotation to the customer | sales | quotations |
| 6 | Turn an accepted quotation into a project | projects | projects |
| 7 | Do and finish a project task | projects | projects |
| 8 | File a net-metering application | discom | discom |
| 9 | Record a customer payment | finance | finance |
| 10 | Receive and issue stock | inventory | inventory |
| 11 | Close a service request | service | service |
| 12 | Attendance and leave | team_hr | team |

- [ ] For each guide: do the job in the local app first, then write each step with the exact button names seen on the screen. Do not write from memory.
- [ ] Take the pictures in the local app with made-up people only. Keep pictures out of the repo; the loader reads them from a folder given by `--pictures`.
- [ ] The loader signs in through the normal API and makes **drafts** only. It takes `--api` and reads the sign-in from the environment. A guide with the same title is skipped, so a second run adds nothing. Test that: run it twice on the acceptance API; the count stays 12.
- [ ] The owner reads the 12 drafts on live and presses Publish. Loading on live needs the owner's yes first.

### Task 11: The videos, one by one

**Files:** Create `tooling/knowledge/prepare-video.sh`.

- [ ] `prepare-video.sh <in> <out.mp4>` uses the installed `ffmpeg`: H.264 `yuv420p`, 1080p at most, 30 fps, AAC, `-movflags +faststart`. It fails when the result is over 100 MB. Test on a 10-second clip: `ffprobe` shows `h264`, and the file plays in Chrome and Safari.
- [ ] Make video 2, "Create a lead", first, as the sample. Script = the guide's steps. Length 1 to 3 minutes, one job per video, made-up people only. The owner approves the sample before the others start.
- [ ] Then make the others in the order of the table. For each: record, prepare, upload in the editor as the guide's video, play it once as a Sales person.
- [ ] Before the first upload on live, check the free disk space. Each video is stored twice on the server (storage and nightly copy). 12 videos of 50 MB need about 1.2 GB.

---

## Done means

- A new Sales person opens Help on the Leads screen, and makes a lead without asking anyone.
- A manager writes and publishes a guide with a video, with no developer.
- A person without the right role cannot see a restricted guide, its files or its name.
- All tests pass, and the owner has approved each PR, the live load and the sample video.
