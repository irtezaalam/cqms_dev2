# CQMS — Construction Quality Management System

A mobile-first Next.js 15 app implementing the rules defined in [`AGENTS.md`](./AGENTS.md):
site inspections → findings → issues → corrective actions → verification,
with strict role permissions and an immutable audit timeline.

## Stack

Next.js 15 (App Router) · TypeScript (strict) · Tailwind CSS · PostgreSQL + Prisma · Auth.js v5 (NextAuth, Credentials)

## Getting started

```bash
npm install
cp .env.example .env        # then fill in DATABASE_URL and AUTH_SECRET
npx prisma migrate dev --name init
npm run db:seed              # creates demo users + 7 sample projects
npm run dev
```

Generate a real `AUTH_SECRET` with `npx auth secret` before deploying anywhere
beyond your own machine.

### Demo accounts (after `npm run db:seed`)

All accounts use the password `asdf` — intentionally simple, by request;
not a real password policy (see the comment at the top of
`prisma/seed.ts`). This replaced an earlier, generic demo roster
(Alex Admin / Green Valley Tower) with a specific one — 7 projects, each
with its own PIC and one of three QCs shared across projects, matching a
real-world team structure rather than a single obviously-fake demo project.

| Role | Name | Email |
|------|------|-------|
| Admin | M Irteza Alam | irteza.alam@cqms.dev |
| QC | Swapnil Das | swapnil.das@cqms.dev |
| QC | Shaleh Mahmud Shakkwar | shaleh.shakkwar@cqms.dev |
| QC | Md Abdullah Al Galib | abdullah.galib@cqms.dev |

| Project | Code | PIC | QC |
|---|---|---|---|
| Edison Desdemona | DESD | A. F. M. Al-Mamun | Swapnil Das |
| Edison Portia | PORT | Md. Kamruzzaman Mondal | Swapnil Das |
| Edison Prospero | PROS | Md. Kamroul Hasan Shikder | Shaleh Mahmud Shakkwar |
| Edison Iris | IRIS | Md. Shafiul | Shaleh Mahmud Shakkwar |
| Edison Adriana | ADRI | Al Mamun Rana | Swapnil Das |
| Edison Luxe Vista | LUXV | Md. Rumman Hossen | Md Abdullah Al Galib |
| Edison Lavinia | LAVI | Chandan Kumar Sutradhar | Md Abdullah Al Galib |

Each PIC's own email follows `firstname.lastname@cqms.dev`
(`prisma/seed.ts` has the exact list). Every project gets a small location
hierarchy (2 Blocks, a few Floors, a Zone, a Room — deep enough to exercise
both work types) and 2 inspections (one Finishing, one Structural), each
with 2 Observations and 2 Issues — one Issue per inspection pre-triaged
(assigned to that project's PIC, a rotating severity, an SLA due date),
the other left untriaged, so both dashboard states are populated
out of the box. No Project Manager account was seeded — none was named in
the request this roster came from, so none was invented; add one via
`/admin/users` if you want to test that view.

## Fixed in this revision

A self-review after the first version turned up real bugs, not just
rough edges. In priority order:

1. **No logout, and `/login` stayed reachable while signed in.** Added
   `src/components/layout/sign-out-button.tsx` (in the desktop sidebar
   footer and a new `src/components/layout/mobile-top-bar.tsx` present on
   every page), and `src/app/(auth)/layout.tsx` to redirect an
   authenticated user away from `/login`.
2. **Project data wasn't actually isolated between projects.** Several
   pages under `src/app/(app)/projects/[projectId]/**` fetched by raw ID
   with no membership check — any logged-in user who knew/guessed a
   `projectId` could view another project's members, inspections, and
   findings. Added `requireProjectAccess()` in `src/lib/session.ts`
   (resolves to a 404, not a 403, so it doesn't even confirm the project
   exists) and applied it everywhere it was missing. Also closed two
   related gaps in the *mutations*: `createIssue` and `reassignPic` took
   `inspectionId`/`findingId`/`assignedPicId` from client input without
   verifying they actually belonged to the claimed project — both now
   verify against the database before writing.
3. **`CorrectiveAction.status` never actually changed.** Defined in the
   schema and rendered in the UI, but no code path wrote `VERIFIED` or
   `REJECTED` to it — every corrective action showed "SUBMITTED" forever.
   Fixed in `verifyIssue` (`src/actions/issues.ts`).
4. **Comment attachments were a no-op.** AGENTS.md requires "file
   attachments allowed" on comments; the form hardcoded `attachmentUrls: []`.
   `CommentThread` now uses `CameraCapture` like every other evidence form.
5. **No concurrency guard on issue status changes.** Two QC users acting
   on the same issue at the same moment could both pass the transition
   check and both write, double-firing timeline/notification side effects.
   `applyIssueStatusChange()` in `src/lib/issue-lifecycle.ts` now guards
   every status write with `WHERE status = expectedFrom`, so only one
   request can win; the other gets a clear "refresh and try again" error.
6. **Two server actions existed with no UI calling them.**
   `completeInspection` and `reassignPic` were fully implemented and
   permission-checked but unreachable. Added
   `CompleteInspectionButton` and `ReassignPicControl`.
7. **Unbounded list queries.** `/issues` and `/admin/users` now paginate
   (`src/components/ui/pagination.tsx`); `/issues` also got the status
   filter UI — the backend filtering logic existed from the start but
   nothing in the UI could actually set it.
8. **Dashboards weren't role-gated.** Any authenticated user could
   navigate straight to `/dashboard/management` (or `/qc`, `/pic`)
   regardless of their role. Each now redirects back to `/dashboard` if
   the signed-in role doesn't match.
9. **`CameraCapture` props broke shared consumers.** Requiring `projectId` and `category` as
   mandatory props broke `<CameraCapture />` calls in `comment-thread.tsx` and
   `corrective-action-form.tsx`. Marked both props as optional with safe fallbacks
   (`"general"` / `"uncategorized"`), allowing custom pathing in `LogFindingForm` without
   breaking simple photo uploads elsewhere.
10. **File-naming pipeline used internal DB CUIDs.** Image paths were using database CUIDs
   (`cmrrc...`) and observation types (`muo`) instead of human-readable project codes (`GVT`) and
   observation categories (`Waterproofing`). Refactored prop pipeline to pass `projectCode`
   separately from `projectId`, preserving Prisma database integrity while fixing local storage
   and path formatting (`/uploads/GVT/waterproofing/GVT_waterproofing_...jpg`).

## Fixed in this round

A third self-review pass, focused on what the QC workflow redesign might
have introduced plus a few longer-standing issues a fresh read turned up:

- **Due dates could show "overdue" before they actually were.**
  `isOverdue()` compared exact timestamps; a date picked via
  `<input type="date">` parses as UTC midnight, so something "due today"
  could already read as overdue from the first hour of that UTC day.
  Fixed to compare calendar days with a full day of grace
  (`src/lib/utils.ts`). `formatDate`/`formatDateTime` now also pin a fixed
  `timeZone` — without one, the same Date can format differently between
  server rendering and client hydration (a real React hydration-mismatch
  risk, since `CommentThread` renders timestamps in a Client Component),
  and it gives `isOverdue` a consistent definition of "today" to compare
  against.
- **The "logged" confirmation in `LogFindingForm` went stale.** It only
  cleared on the next *error*, not when the QC started the next entry —
  log an issue, start typing the next description, and the old green
  "Issue logged" message just sat there. Every field setter now routes
  through a small wrapper that clears it on the first edit.
- **No server-side `.trim()` anywhere.** Checked every validation schema —
  none trimmed before checking `.min()`, so whitespace-only input could
  pass server-side validation that the UI's own (client-only) trim-based
  checks would have blocked. Added `.trim()` to every genuine free-text
  field across all schemas (never to passwords — trimming those would
  silently change the value).
- **Pagination didn't clamp out-of-range pages.** `?page=50` on a 3-page
  list rendered an empty list next to "Page 50 of 3" instead of bouncing
  to a valid page. Added `redirectIfPageOutOfRange()`
  (`src/lib/pagination.ts`), used by both `/issues` and `/admin/users`.
- **No way to undo "mark inspection complete."** Added `reopenInspection()`
  and a button for it. While touching this, also fixed a real bug in
  `completeInspection`: it only called `revalidatePath` on the
  *inspections list*, not the *detail page the button actually lives on*
  — so clicking it might not visibly update the page you were looking at
  until you navigated away and back. Both actions now revalidate both.
- **Raw Zod errors reaching the UI.** A failed `schema.parse()` throws a
  ZodError whose `.message` is a stringified array of every failing issue
  — technically an `Error`, so every form's `err instanceof Error ?
  err.message : ...` pattern displayed it as a JSON blob instead of a
  sentence. Added `parseInput()` (`src/lib/parse-input.ts`) as a drop-in
  replacement for `schema.parse()` across every action — fixed once,
  centrally, rather than touching every form's catch block.
- Smaller: the Observation/Issue toggle buttons in `LogFindingForm` now
  have `aria-pressed`/`aria-label`, matching the pattern already used in
  `IssueViewToggle`; `getInspectionDetail` no longer selects the unused
  `issues` relation; `CameraCapture`'s file inputs now reset their value
  after reading, so re-selecting the exact same photo reliably fires
  `onChange` again.

**Migration note:** making `Inspection.building/floor/zone` required
(`String?` → `String`) will fail to migrate against a database that
already has inspections with nulls in those columns — e.g. if you tested
an earlier version of this scaffold locally before this change landed. If
`npx prisma migrate dev` errors out here, either run
`npx prisma migrate reset` against your dev database (destructive — only
for throwaway dev data) or backfill the nulls with a manual `UPDATE`
before letting the migration add the `NOT NULL` constraint. A fresh
database has no issue since the very first migration already reflects the
current, required-fields schema.

## QC workflow redesign

The original inspection → finding → issue flow technically worked but was
genuinely bad for the actual job: a QC walking a floor and logging several
issues in a row got bounced to a separate page and out of the inspection
sheet after every single one. Reworked based on a back-and-forth about how
a real site visit actually goes:

- **Inspections now require a location at creation** (building/floor/zone)
  — an inspection is a visit to a defined area, not optional metadata.
  `Inspection.building/floor/zone` are non-nullable in the schema now (was
  `String?`, needs a fresh `prisma migrate dev`).
- **Finding and Issue creation merged into one action, one form.**
  `logFinding()` (`src/actions/findings.ts`) replaces the old two-step
  createFinding → redirect to a separate page → createIssue. Picking
  "Issue" just reveals severity/PIC/due-date fields inline in the same
  form — no navigation, one transaction creates both rows together.
- **The form never navigates away on success.** It clears the
  fields specific to that one entry and is immediately ready for the
  next, because one visit usually produces several findings.
- **Location is sticky, not reset.** building/floor/zone default from the
  inspection but stay at whatever was last typed across submissions
  (rather than snapping back to the inspection's original value) — the
  next finding is usually in the same spot the QC is already standing in.
  Still freely editable per entry for when that's not true.
- **The standalone "raise issue" page is gone.** There's no longer a
  client-supplied `projectId` to cross-check against `inspectionId` —
  `logFinding()` always derives the project from a freshly-looked-up
  Inspection row — so the whole "do these IDs actually belong together"
  validation that `createIssue()` used to need for `projectId`/
  `inspectionId` doesn't apply anymore. `assignedPicId` still arrives as
  real client input (a dropdown choice) and is still checked against
  project membership.
- **Findings list is collapsed by default** (a native `<details>`, no
  extra client JS) so the capture form stays the focus, with the count
  always visible and the full list one tap away.

## Walked through as the QC actually using it

The previous round fixed the *navigation* problem (one form, stays on the
page). This round came from a closer walkthrough — actually narrating what
it's like to use this as a QC standing on site with a phone — which
surfaced friction the navigation fix alone didn't touch:

- **Severity/PIC/due-date no longer block logging an issue.** The real
  complaint wasn't about severity (assessing that on the spot is the QC's
  job) — it was specifically PIC assignment ("I don't always know who the
  right PIC is yet") and due date ("I'm not supposed to be inventing a due
  date on the spot, I'm supposed to be following policy"). `Issue.severity`,
  `assignedPicId`, and `dueDate` are now nullable in the schema; the PIC
  field defaults to "Assign later" and the due date defaults to a
  policy-computed suggestion from severity (see `src/lib/sla.ts` — the
  specific day counts there are a placeholder, not a real company SLA,
  flagged in the file). A new `triageIssue()` action fills these in
  whenever the QC (or anyone else) is ready; it's re-callable, doubling as
  the fix for a wrong pick made in a hurry. `TriageForm` shows on the issue
  detail page whenever any of the three is still missing, and both the QC
  and Management dashboards surface a "Needs triage" count and queue.
- **One photo capture session instead of one camera launch per photo.**
  The native `<input capture="environment">` approach launches the OS
  camera app and returns to the page after every single shot — a real
  platform limitation (especially on iOS Safari), not something fixable
  by changing attributes on that input. `LiveCameraSession`
  (`src/components/camera/live-camera-session.tsx`) opens the camera
  in-page via `getUserMedia` instead, with a live preview and a shutter
  the QC can tap repeatedly, building a filmstrip, before tapping "Done"
  once. Falls back to the original file-input behavior wherever
  `getUserMedia` isn't available (older browsers, non-HTTPS, permission
  denied) — `CameraCapture`'s external API didn't change, so every
  existing caller (corrective actions, comments) gets this for free.
- **The PIC dropdown shows trade, not just a name.** Added
  `ProjectMember.trade` (e.g. "Electrical", "MEP") so a list of ten PICs
  reads as "Ahmed Khan — Electrical" instead of forcing whoever's
  assigning to already know who does what. Set when adding a member
  (`AddMemberForm`), shown everywhere a PIC is picked (`LogFindingForm`,
  `TriageForm`, `ReassignPicControl`).
- **Typo fixes.** "I make a typo in a severity... there's no way to fix
  it" is solved for severity/PIC/due-date by `triageIssue` being
  re-callable. The equivalent for a Finding's own description/category
  is `editFinding()` — bounded to while the parent inspection is still
  open, with an inline "Edit" affordance in the collapsed findings list.
- **Inspection titles are optional.** "Typing a title before I've even
  looked at anything feels backwards." `createInspection` generates a
  real default (`Tower A · Floor 12 · North wing — Jun 30, 2026`) from the
  location + date when the QC doesn't provide one.
- **The form scrolls back into view after submitting.** Filling in
  PIC/due-date scrolls the page down past the description field; without
  scrolling back, the next entry's first keystroke would land off-screen.
- **A real offline check, not a fake one.** If `navigator.onLine` is
  false, submitting now shows an honest "you're offline, this wasn't
  saved" message instead of a confusing failed-fetch error. This is
  explicitly NOT a real offline-first rewrite — there's no IndexedDB
  queue, no service worker, no background sync, and nothing here lets a
  QC keep working through a dead zone and have it sync later. That's a
  meaningfully larger undertaking (queueing photo uploads specifically is
  the hard part, given their size) and is listed as a known gap below
  rather than something this round claims to solve.

## Walked through as the PIC receiving issues

A companion walkthrough to the QC one above — narrating what it's like to
be the PIC on the receiving end of issues and observations, which
surfaced a different category of problem: not navigation friction, but
information that existed in the database and never reached the person who
needed it.

- **Notifications were write-only.** `Notification` rows were created
  correctly on issue assignment, triage, and rejection, but no UI
  anywhere read from that table — a PIC's only way to know about a new
  issue was to open the app and check their dashboard manually. Added
  `NotificationBell` (`src/components/layout/notification-bell.tsx`), a
  persistent bell with an unread-count badge in both the desktop sidebar
  and mobile top bar, fetched server-side in the `(app)` layout for
  correct SSR on first paint. Opening it marks everything read via
  `markAllNotificationsRead()`.
- **The PIC dashboard was sorted with untriaged issues first.**
  `ORDER BY dueDate ASC` sorts `NULL` first in Postgres — so issues with
  no due date yet (nothing for the PIC to act on) floated above issues
  with real, actionable due dates. Every `orderBy: { dueDate: ... }` in
  `src/lib/queries.ts` and the pages that build their own queries now
  uses `{ sort: "asc", nulls: "last" }`.
- **"Due today" and "Overdue" could double-count the same issue.**
  `getPicDashboardStats` used `new Date().setHours(...)` — local server
  time — while `isOverdue()` (fixed in an earlier round) uses UTC. An
  issue due sometime "today" in UTC could already read as overdue in
  local time, incrementing both stat cards for the same issue. Both now
  use explicit UTC boundaries, and "due today" is a half-open interval
  that excludes anything already caught by the overdue query.
- **No feedback on why a corrective action was rejected.** The QC's
  rejection note existed only in `TimelineEvent.metadata`, several
  scroll-lengths below where the PIC would actually be looking. The issue
  detail page now correlates each `CORRECTIVE_ACTION_SUBMITTED` event with
  its matching `VERIFICATION_COMPLETED` event and passes the note directly
  into `CorrectiveActionList`, which renders it inline on the rejected
  action itself. The QC's note field is now also required in the UI (not
  just the schema) when rejecting or requesting more info — there's always
  something to show.
- **Exception requests carried a hardcoded reason.** The textarea on the
  issue-actions panel was shared with the QC's verification form, which a
  PIC never sees — every PIC exception request silently arrived with the
  literal placeholder text `"Exception requested from issue detail"`
  instead of anything the PIC typed. `IssueActions` now gives every action
  its own state and its own textarea; the exception request specifically
  requires real text (min 3 characters) before it can be submitted.
- **The PIC dashboard mixed "needs your action" with "already submitted,
  waiting on QC."** The single list excluded only `CLOSED`, so a PIC with
  ten issues — seven of them `PENDING_VERIFICATION` — saw the same ten
  items every day with no way to tell which needed them right now. Split
  into `listIssuesNeedingAction()` (OPEN/IN_PROGRESS/REOPENED/
  EXCEPTION_REJECTED) and `listIssuesWaitingOnQc()`
  (PENDING_VERIFICATION/EXCEPTION_REQUESTED/EXCEPTION_APPROVED), rendered
  as two separate sections.
- **No way to filter by severity.** A PIC working several trades'
  worth of issues had one flat list, unable to isolate "just the Critical
  ones." Added `SeverityFilter`, used on both `/dashboard/pic` and
  `/issues` (which also generalized `IssueStatusFilter` from
  hardcoded-to-`/issues` to path-parameterized, so both filters share the
  same pattern and compose together).
- **The PIC couldn't see what the QC actually photographed.** Issue
  detail showed a text description and location only — the original
  finding's photos weren't included in the query at all
  (`finding: true` returns scalars only, not the attachments relation).
  Fixed in `getIssueDetail`, with the photos now shown near the top of
  the issue detail page, before the PIC scrolls past everything else to
  find them.

## Walked through as the executive looking at the dashboard

A third persona walkthrough — an Admin overseeing many projects, opening
the Management Dashboard expecting to answer "how are we doing" in five
minutes. This surfaced a different category of problem again: not
navigation, not missing feedback, but a monitoring page that couldn't
actually be used to monitor anything.

- **No audit trail UI anywhere.** AGENTS.md lists `audit_logs` as a
  required table specifically for defensibility, and calls timeline
  immutability "VERY IMPORTANT" — but the table, while written to by a
  few actions, had no page anywhere that read from it. Fixed with a new
  Admin-only `/admin/audit-log` page (`listAuditLogs()` in
  `src/lib/queries.ts`), plus `archiveProject`/`unarchiveProject` (see
  below) now write to it too, since those are exactly the kind of
  business-significant actions an audit trail exists for.
- **Every number on the dashboard was a dead end.** No `Link` or `href`
  anywhere — the project ranking, the stat cards, the severity bar were
  all static. `StatCard` and `SeverityDistribution` both gained an
  optional link prop (backward compatible — the QC/PIC dashboards that
  don't pass it are unaffected), and the project ranking rows are now
  links to `/projects/[id]`. Two of the five stat cards (Overdue, Needs
  Triage) needed `/issues` to support new boolean filters
  (`?overdue=true`, `?needsTriage=true`) since neither maps to an
  existing status/severity value — added both, built defensively so an
  explicit `?status=` in the URL can't be silently overwritten if
  combined with either boolean filter.
- **No trend line.** "Issue trends" is an explicit AGENTS.md requirement,
  flagged as unbuilt across two earlier rounds. Added `getIssueTrends()` —
  created/closed counts bucketed by week — and `TrendChart`, a dependency-
  free SVG line chart (AGENTS.md: "do not introduce new libraries without
  approval," and two polylines on a shared scale doesn't need one).
  Bucketed in JS rather than a SQL `date_trunc`, since this sandbox has no
  live Postgres to verify raw-SQL syntax against.
- **No way to tell a people problem from a project problem.** Project-
  level ranking alone doesn't say whether a bad number is one
  overwhelmed PIC or a genuinely harder site. Added `getPicWorkloadRanking()`
  (open + overdue issue counts per PIC, across every project they're on —
  not scoped to one project, since workload is a person-level question)
  and `getQcActivityRanking()` (inspections completed per QC). Kept both
  deliberately simple — no rejection rates or cycle-time-per-person — to
  avoid the kind of multi-step correlation logic that's the highest bug
  risk in this codebase.
- **No staffing-gap signal.** A project with zero QC or zero PIC members
  never gets inspected or worked, and nothing said so anywhere — the
  project just looked quiet rather than broken. Added
  `getUnstaffedProjects()` and a warning banner on the dashboard listing
  exactly which projects are missing which role.
- **No way to retire a finished project.** `Project.isArchived` existed
  and every query already respected it, but no action ever set it —
  `src/actions/projects.ts` only had `createProject`/`addProjectMember`.
  Added `archiveProject`/`unarchiveProject` (Admin-only, reversible, both
  write an audit log entry) and a "Show archived" toggle on the projects
  list — without it, an archived project would become permanently
  invisible in the UI the moment it was archived.
- **Users page was a flat roster.** No indication of which project
  anyone was actually staffed on. `getUsersWithMemberships()` replaces
  the old `listUsers()` (removed — duplicating the same paginated query
  with a narrower shape once this existed) and the page now shows each
  user's project memberships, role, and trade inline.
- **No export.** Nothing anywhere let an Admin or PM pull a CSV for a
  board deck or finance request. Added a real route handler,
  `src/app/api/export/issues/route.ts` — a genuine downloadable feature
  built into the app (not a file generated for this conversation),
  scoped to whatever projects the caller can see, linked from a plain
  `<a href>` on the dashboard so no client JS is needed for the download.
- **Fixed a pre-existing N+1 while already rewriting this page.** The old
  project ranking ran one `prisma.issue.count()` per project inside a
  `.map(async ...)` loop — flagged as a known gap two rounds ago. Now a
  single `groupBy` for every project's closed count.

## Project-specific location hierarchy (new feature)

A ground-up feature build, not a fix — a per-project, 4-tier configurable
location hierarchy (Block/Floor/Zone/Room, or whatever an admin renames
those tiers to), replacing the free-text `building`/`floor`/`zone` fields
that `Inspection`/`Finding`/`Issue` had before. Requested with a detailed
spec; a few things were clarified with the user before implementation
(see the exchange in conversation) since the spec was internally
inconsistent in one place and left several real architecture decisions
open:

- **Tier 5 (free text) is always optional**, for both work types — the
  original spec contradicted itself here (said optional, then said "the
  issue cannot be submitted until all five tiers are completed" one line
  later); resolved as always-optional per the user's direct answer.
- **Deleting a location is a soft-delete (archive).** A hard delete would
  either cascade-destroy or orphan any existing Issue/Finding still
  referencing that node — unacceptable given how central audit-trail
  integrity is to the rest of this system. `archiveLocationNode()` also
  archives every descendant (an archived Tier 1's children shouldn't stay
  independently pickable), but `unarchiveLocationNode()` does NOT cascade
  in either direction — a child simply won't appear as pickable while its
  parent stays archived anyway, so there's no inconsistent state that
  forcing a cascade would actually resolve.
- **Inspections carry no location of their own at all.** The QC's first
  logged Finding in an inspection establishes the location; it then stays
  "sticky" as the default for the next Finding, and updates whenever the
  QC changes it — ideal for a walking inspection. Implemented with no
  extra "current sticky location" column: `Finding` rows are already
  fetched newest-first, so `findings[0]` (if any) IS the most recent
  location, no separate state to keep in sync. Within one continuous page
  session, "sticky" falls out for free from simply never resetting
  `LocationPicker`'s internal React state after a submit — only Tier 5
  (locationDetail) is cleared each time, since a precise note like "Near
  Window 02" describing one finding usually shouldn't carry over to the
  next.

Other real architecture decisions made along the way:

- **One `locationNodeId` FK, not four.** `Finding`/`Issue` reference
  whatever the DEEPEST tier selected was, not four parallel nullable tier
  columns. The full breadcrumb is resolved via a fixed-depth nested
  Prisma `include` (`parent.parent.parent`) — safe specifically because
  tier depth is a hard-coded constant (`MAX_TIER = 4` in
  `src/lib/location-tree.ts`), not a general arbitrary-depth tree. This
  also makes the mandatory-tier business rule trivial: "Tier 1+2
  required" is just "selected node's own tier >= 2," not four nullable
  columns to reconcile.
- **Work type lives on the Inspection, not per-Finding.** "Finishing
  inspection" vs "structural inspection" governs every Issue logged
  within it — a QC does one or the other on a given walk, not a mix.
- **Cascading dropdowns fetch on demand**, not from a prefetched whole-
  project tree. A large project could have thousands of Tier 4 nodes;
  `getLocationChildren()` (`src/actions/locations.ts`) only ever fetches
  one tier's worth scoped to whatever parent was just picked, keeping
  every dropdown fast regardless of how large the hierarchy grows —
  important given AGENTS.md's "prioritize speed over density" for the
  QC's mobile capture flow. This is also a `"use server"` action rather
  than a `src/lib/queries.ts` function specifically because it needs to
  respond to a Client Component's `onChange`, and it still independently
  verifies project membership before returning anything — every server
  action is a publicly invokable endpoint regardless of which UI happens
  to call it, and skipping that check here would have reintroduced the
  exact project-isolation class of bug fixed in an earlier round.
- **"Move to a different parent" is a plain reassign-parent dropdown**,
  not a drag-and-drop tree — simpler to build correctly and verify
  without a live browser to visually test a recursive tree UI against.
  Same reasoning for the whole admin management page: a flat list grouped
  by tier (`LocationTreeManager`) rather than a nested/indented tree
  view.
- **The admin location-management UI is entirely Admin-only** (global
  role, same `project:manage`-equivalent check as `createProject`/
  `archiveProject`), matching "users with permission to create or manage
  projects."

**Migration note:** this is a genuinely breaking schema change —
`Inspection.building/floor/zone` and `Finding`/`Issue.building/floor/zone`
are gone entirely, replaced by `LocationNode` + `locationNodeId` +
`locationDetail` + `Inspection.workType`. There is no automatic backfill
from old free-text location strings into the new structured hierarchy —
free text like `"Tower A"` has no reliable way to map onto a specific
`LocationNode` row without human judgment. A database with existing
inspections/issues from before this round needs either a fresh
`prisma migrate reset` (destructive, dev-only) or a manual one-time script
that creates `LocationNode` rows from the distinct old string values and
relinks existing rows — not something this scaffold attempts
automatically.

## Walked through every role again, then fixed what turned up

A fourth pass — go through QC, PIC, Admin, and (reasoning from the code,
since none was seeded) Project Manager one more time, specifically looking
for friction the location-hierarchy and multi-project seed-data rounds
might have introduced or exposed. Two were reported directly and verified
against the code before fixing anything else:

- **QC dashboard's "New inspection" always guessed the first project.**
  Hardcoded to `projects[0].id` — harmless with one project, a real bug
  with several. The new seed data makes this concrete: Swapnil Das is QC
  on three projects, and the button used to silently route him to
  whichever sorts alphabetically first regardless of which site he's
  actually on. `NewInspectionButton`
  (`src/components/inspections/new-inspection-button.tsx`) shows a plain
  one-tap link when there's only one project (no picker when there's
  nothing to pick), and an inline project select + button when there's
  more than one.
- **The mobile nav's camera button ignored the viewer's role.** The single
  most prominent button on the phone went to `/capture` for every role,
  but `/capture`'s only job — pick an inspection to log a finding into —
  requires `finding:create`, which PIC doesn't have. `/capture` is now
  role-aware: QC/Admin keep the existing inspection-picker; PIC instead
  picks one of their own open issues and lands on that issue's detail
  page, where their real evidence flow (`CorrectiveActionForm`'s camera)
  already lives. `PROJECT_MANAGER` has no camera-relevant action anywhere
  in the app, so `MobileNav` (now role-aware, via a `role` prop threaded
  from `(app)/layout.tsx`) doesn't show them the shortcut at all — falls
  back to a plain, evenly-spaced 3-tab bar instead of a button that leads
  nowhere.
- **`/capture`'s own empty state was a dead end.** "No open inspections.
  Start one from a project page first." — with no link. Fixed alongside
  the role-awareness work above.
- **`AddMemberForm` required typing a user's exact email from memory.**
  No dropdown, no browsing who exists. Replaced with a picker
  (`getUsersNotOnProject()` in `src/lib/queries.ts` — every user not
  already on this project) plus a second mode, "Create new user," for
  when the person doesn't have an account at all yet.
- **Creating a user and staffing a project were two fully disconnected
  flows.** `createUser()` never touched project membership at all — the
  only bridge was a text hint linking to a completely separate page. New
  `createUserAndAddToProject()` (`src/actions/users.ts`) does both in one
  transaction, so there's no partial-failure state where the account
  exists but was never actually added (or the reverse).
- **Finishing project creation skipped staffing entirely.** `ProjectForm`
  used to route straight to `/locations` after creating a project, never
  mentioning members. Now routes to the plain project page instead, which
  itself gained a staffing-gap banner (missing QC/PIC, inline on the page
  itself — not just the dashboard-wide version) so an unstaffed brand-new
  project is impossible to miss.
- **No way to remove someone from a project, and no visible way to change
  their role.** Role change technically worked before (re-submitting the
  add-member form with the same email upserts the role) but nothing
  hinted this was possible. Added `removeProjectMember()` and gave every
  member row its own inline "change role" / "remove" controls
  (`ProjectMemberRow`, `src/components/projects/project-member-row.tsx`)
  — Admin-only; everyone else still sees the member list, just without
  the edit affordances.

## Cloning a location layout onto other floors

A separate, concrete ask: "multiple floors with the same exact layout but
some in the middle could have a difference in layout... admin needs to
input manually all the same data for each floor which could be tedious."
This was flagged as a known, deliberately-unbuilt gap when the location
hierarchy feature first shipped ("no bulk import... a meaningfully
different scope of work") — this round builds the specific version of it
that actually matches the real scenario: not a generic CSV importer, but
"build one floor's layout once, apply it to as many other floors as share
it, in one action; floors with a different layout are just left out and
handled separately."

`cloneLocationSubtree()` (`src/actions/locations.ts`) and its schema
(`src/lib/validations/location.ts`) walk a source node's descendant
subtree and recreate an isomorphic copy under one or more targets — both
existing empty nodes (picked from a list) and brand-new ones (typed as
names, created on the fly under the source's own parent). Recursion is
safe and bounded by construction: at most 3 levels deep from a Tier 1
source, since `MAX_TIER` is a hard constant. Targets that already have
children are rejected up front with a clear, specific error rather than
silently merged or overwritten — the UI (`CloneLocationForm`,
`src/components/locations/clone-location-form.tsx`) pre-filters every
candidate list to what the action would actually accept, so that
rejection should never actually be hit through normal use. Every clone
writes one audit log entry recording the source, targets, and total
nodes created — this can create a lot of rows in one action, more
consequential than a single add/rename.

## How the AGENTS.md rules map to code

| Rule | Where it's enforced |
|---|---|
| Inspection → Finding → Issue hierarchy | `prisma/schema.prisma` relations; `src/actions/{inspections,findings,issues}.ts` |
| Issue lifecycle (strict states/transitions) | `src/lib/issue-lifecycle.ts` — single source of truth, called from every action that changes `Issue.status` |
| Role permissions, backend-enforced | `src/lib/permissions.ts` (`assertPermission`) + `src/lib/session.ts` (`requireProjectRole`) called at the top of every server action in `src/actions/*`. UI hiding of buttons (`src/components/issues/issue-actions.tsx`) is a convenience only |
| "PIC cannot close issues / only QC can close" | Enforced twice: the permission grant never includes PIC, and `assertCanClose()` in `src/lib/issue-lifecycle.ts` is called explicitly as defense in depth |
| Immutable timeline | `src/lib/timeline.ts` is the only code path that ever writes a `TimelineEvent`; there is deliberately no update/delete function anywhere in the codebase |
| Numbering system (`DESD-INSP-2026-001`) | `src/lib/numbering.ts`, atomic via the `NumberSequence` table + a DB transaction |
| Mobile-first, camera-first evidence | `src/components/layout/mobile-nav.tsx` (bottom tab bar + camera shortcut), `src/components/camera/camera-capture.tsx` (`capture="environment"`) |
| Table + Card view toggle | `src/components/issues/issue-view-toggle.tsx` |
| Dashboards (Management / QC / PIC) | `src/app/(app)/dashboard/{management,qc,pic}/page.tsx`, routed by role from `src/app/(app)/dashboard/page.tsx`. Management includes issue trends, PIC/QC workload ranking, and a staffing-gap warning — see "Walked through as the executive" above |
| Audit trails and reporting | `AuditLog` model + `src/lib/audit.ts` (writer, partial coverage — see Known Gaps), `/admin/audit-log` (`listAuditLogs()` in `src/lib/queries.ts`, Admin-only reader), CSV export at `src/app/api/export/issues/route.ts` |
| Dark mode | `src/components/layout/theme-toggle.tsx` (manual — no extra library) |
| Project-specific location hierarchy | `LocationNode` model + `src/lib/location-tree.ts` (tier/mandatory-depth rules) + `src/actions/locations.ts` (CRUD, Admin-only) + `LocationPicker`/`LocationTreeManager` (`src/components/locations/`) — see "Project-specific location hierarchy" above |

## Decisions made where AGENTS.md left things open

AGENTS.md is explicit about several "STRICT" rules but doesn't fully specify
everything needed to build a working system. Where a decision had to be
made, it's called out in a code comment at the point of the decision. The
main ones:

- **Auth**: Credentials (email/password) with JWT sessions — there's no
  self-serve signup; an Admin provisions every account (`/admin/users`).
- **Full issue lifecycle**: AGENTS.md names the optional exception states
  but not the core ones. See the diagram at the top of
  `src/lib/issue-lifecycle.ts`.
- **Who can request/decide an exception**: PIC or QC can request one;
  only QC/Admin can approve or reject it.
- **Evidence storage**: photos are captured client-side and stored as
  base64 data URLs directly on `Attachment.url` — this makes the whole
  capture → evidence → gallery flow work with zero extra infrastructure,
  but isn't sized for production photo volume. Swap in S3/GCS
  presigned-upload before relying on this for real evidence — see the
  comment in `src/components/camera/camera-capture.tsx`.

## Known gaps / natural next increments

Left out deliberately to keep this a scoped, reviewable starting point
rather than a sprawling first commit — in keeping with AGENTS.md's own "AI
coding rules" (incremental building, scoped changes):

- **Audit logging isn't on every mutation.** `src/lib/audit.ts` and the
  inline `prisma.auditLog.create()` calls in `src/actions/projects.ts` and
  `src/actions/locations.ts` cover the highest-signal events (issue
  created/closed/triaged, finding edited, project archived/unarchived,
  every location hierarchy change), but not every server action writes an
  entry yet — comments and corrective-action submissions, for instance,
  don't. (Both a writer and a reader now exist — see `/admin/audit-log` —
  this gap is about coverage, not visibility.)
- **Due-soon/overdue reminder jobs** — the data needed (issue due dates) is
  all there; nothing currently runs on a schedule to send them.
- **No password-change flow.** An Admin sets a temporary password at
  account creation; there's no way for a user to change it themselves
  afterward, and no "deactivate user" UI even though `User.isActive` is
  already checked at login.
- **No rate limiting on login attempts.**
- **Pagination covers the highest-traffic lists** (`/issues`,
  `/admin/users`, `/admin/audit-log`) but the projects list, per-project
  inspections list, and inspections-within-an-inspection findings list
  still do unbounded `findMany` calls — fine at demo scale, not at real
  scale.
- **No real offline support.** See the note above — what exists is an
  honest "you're offline" message before a failed submit, not a queue
  that lets a QC keep working in a dead zone and sync later. A real
  version needs a service worker, an IndexedDB-backed queue (photos
  especially, given their size), and a background-sync/conflict-
  resolution story for when the same issue was triaged by someone else
  while the QC was offline. Meaningfully bigger than anything else in
  this list.
- **Notification bell only supports "mark all as read."** Opening the
  bell marks everything read at once; there's no per-notification
  dismiss or a persistent notification history/archive view — once
  marked read, a notification is gone from the dropdown for good (the
  row still exists in the database with `isRead: true`, just nothing
  surfaces it again).
- **Exception reason has only a 3-character minimum.** Real enough to
  block an empty submission, but not enough to guarantee a genuinely
  useful explanation — "n/a" would pass. Left loose deliberately rather
  than guessing at a "real" minimum length that might just frustrate
  legitimate short reasons.
- **PIC/QC rankings are deliberately simple.** Open-issue count and
  inspection count only — no rejection rate, no average time-to-close, no
  per-person cycle time. Real, useful next metrics, but each would need
  the kind of multi-event correlation logic (see the rejection-note
  correlation in the issue detail page) that's the highest bug risk in
  this codebase, so they were left out rather than rushed.
- **Trend chart is a fixed 8-week window with no controls.** No way to
  switch to 4/12/26 weeks, no per-project trend (it's always across every
  project the viewer can see). The underlying `getIssueTrends(projectIds,
  weeks)` already accepts a custom window — only the UI control to change
  it is missing.
- **CSV export has no date-range or column selection** — it's every issue
  across every visible project, every time. Good enough for "give me
  something to paste into a spreadsheet," not a real reporting tool.
- **Bulk import is now partial, not absent.** `cloneLocationSubtree()`
  solves the specific "many floors, one shared layout" case — but there's
  still no way to bulk-create locations that AREN'T copies of something
  that already exists (e.g. pasting a spreadsheet of 30 distinctly-named
  floors with no common template). A CSV-paste or spreadsheet-upload
  importer for genuinely fresh data is still a real, valuable next step;
  deliberately not built here, since it's a meaningfully different scope
  of work (parsing, per-row validation, bulk transaction) than either the
  original tree CRUD or the clone feature.
- **No search/type-ahead in the location dropdowns.** Fine for a
  reasonably sized tier (dozens of options), but a plain `<select>` gets
  unwieldy if one project genuinely has, say, 200 rooms under one wing.
- **No automated tests.** The issue lifecycle and permission matrix are
  exactly the kind of logic that benefits most from unit tests — there
  aren't any yet.
- **Not compiled.** This was built and reviewed by hand in a sandbox with
  no network access, so `npm install` / `tsc` could never actually be run
  against it. Run `npm run typecheck` yourself before trusting it fully.

**Migration note (this round):** `Issue.severity`/`assignedPicId`/`dueDate`
went from required to nullable, and `ProjectMember` gained an optional
`trade` column — both are widening changes (`NOT NULL` → nullable, plus a
new nullable column) that migrate cleanly against existing data with no
backfill needed, unlike the earlier `Inspection` location fields going the
other direction (nullable → required, which does need the backfill
described in the migration note above, under "Fixed in this round").

## Project structure

```
prisma/schema.prisma          All 11 required tables + enums
src/auth/                     Auth.js v5 config (edge-safe + full)
src/lib/                      permissions, issue lifecycle, numbering, timeline, queries
src/actions/                  Server actions — one mutation per exported function, all "use server"
src/components/               UI, grouped by feature
src/app/(auth)/login          Public route
src/app/(app)/                Everything behind auth, wrapped in the sidebar/mobile-nav shell
```
