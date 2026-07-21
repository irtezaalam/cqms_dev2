# AGENTS.md — CQMS (Construction Quality Management System)

## Project overview

CQMS is a mobile-first Construction Quality Management System used for managing:

- Site inspections
- Quality findings (Observations & Issues)
- Corrective actions
- Verification workflows
- Project dashboards
- Audit trails and reporting

This is a workflow-critical enterprise system, not a simple CRUD app.

---

## Tech Stack

| Layer | Technology |
|------|------------|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS |
| Database | PostgreSQL + Prisma |
| Authentication | NextAuth.js (Auth.js v5) |

---

## Core System Rules (CRITICAL)

These rules MUST always be followed by AI-generated code.

---

### 1. Inspection → Finding → Issue hierarchy

Every inspection produces findings:

- Findings always belong to an Inspection
- Only Issues trigger corrective action workflows

---

### 2. Issue lifecycle (STRICT)

Optional states:

- Exception Requested
- Exception Approved
- Exception Rejected

---

### 3. Role permissions (STRICT ENFORCEMENT)

| Role | Permissions |
|------|------------|
| QC | Create inspections, create issues, verify, close issues |
| PIC | Submit corrective actions, upload evidence |
| Project Manager | Monitoring only |
| Admin | Full system control |

RULES:
- PIC cannot close issues
- Only QC can close issues
- Role checks must be enforced in backend (not UI only)

---

### 4. Timeline immutability

Every issue must maintain an immutable timeline:

Events include:
- Issue created
- Status changed
- Comment added
- Corrective action submitted
- Verification completed
- Issue closed/reopened

Timeline entries:
- Cannot be edited
- Cannot be deleted

---

### 5. Mobile-first rule (VERY IMPORTANT)

- Primary users are on-site (QC + PIC)
- All workflows must be optimized for mobile use
- Camera capture is the default for evidence
- UI must prioritize speed over density

---

## Project Structure

---

## Import alias

Maps to `src/`

---

## Numbering system (STRICT)

### Project Code

Each project must have a short code:

Example:
- Green Valley Tower → GVT
- Metro Bridge → MB

---

### Inspection Number

Example:
GVT-INSP-2026-001

---

### Issue Number

Example:
GVT-QA-2026-001

RULE:
- Never use full project name in IDs
- Only use project code

---

## Inspection rules

- QC creates inspection first
- One inspection can have multiple findings
- Issues can be created from findings or directly inside inspection

---

## Findings module

Two types only:

### Observation
- Informational only
- No workflow required

### Issue
- Requires corrective action workflow

---

## Issue module

Each issue must include:

- Category
- Severity (Critical / Major / Minor)
- Location (Building / Floor / Zone)
- Assigned PIC
- Due date
- Inspection reference

---

## Corrective actions

- PIC can submit multiple corrective actions per issue
- Each submission must include evidence (photos/documents)
- QC must verify before closure

---

## Verification rules

QC can:

- Approve
- Reject
- Request more information

Only QC can close issues.

---

## Comments system

Every issue must include a discussion thread:

- QC comments
- PIC replies
- File attachments allowed

All comments must appear in timeline.

---

## Timeline system

Each issue must automatically track:

- Creation
- Assignment changes
- Status changes
- Comments
- Corrective actions
- Verification actions

Timeline is read-only history log.

---

## Database requirements

Must include:

- users
- projects
- project_members
- inspections
- findings
- issues
- corrective_actions
- comments
- timeline_events
- notifications
- audit_logs

---

## UI/UX rules

- Mobile-first design
- Sidebar navigation
- Table + Card view toggle for issues
- Photo gallery UI required
- Dark mode supported

---

## Dashboard requirements

### Management Dashboard
- Total issues
- Open / closed / overdue
- Severity distribution
- Project performance ranking
- Issue trends

### QC Dashboard
- Inspections completed
- Pending verifications
- Issues raised

### PIC Dashboard
- Assigned issues
- Due today
- Overdue issues

---

## Security rules

- Backend must enforce all permissions
- Do NOT rely on frontend role checks only
- Validate all inputs in server actions / APIs

---

## Git rules

- Do NOT auto-commit unless explicitly requested
- Use feature-based commits only
- Avoid mixing unrelated changes in one commit

---

## AI coding rules (VERY IMPORTANT)

- Do NOT rewrite entire system unless asked
- Keep changes scoped to requested module
- Prefer incremental feature building
- Do not introduce new libraries without approval
- Follow existing structure strictly

---