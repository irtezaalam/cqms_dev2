import type { Role } from "@prisma/client";

/**
 * Central permission matrix.
 *
 * AGENTS.md is explicit: "Role checks must be enforced in backend (not UI
 * only)" and "Do NOT rely on frontend role checks only". Every mutating
 * server action in src/actions/* must call assertPermission() before
 * touching the database — UI-level hiding of buttons (see
 * src/hooks/use-role.ts) is a UX nicety only, never the actual gate.
 *
 * Permissions are intentionally defined per *project role*
 * (ProjectMember.role), not the user's global Role, since a person can hold
 * different roles on different projects. ADMIN is the one global-role
 * override: an ADMIN always passes every check, project membership or not.
 */

export const ACTIONS = [
  "inspection:create",
  "finding:create",
  "finding:edit", // correct a description/category typo shortly after logging — see editFinding()
  "issue:create",
  "issue:triage", // fill in severity/PIC/due-date on an issue logged without them — see triageIssue()
  "issue:comment",
  "issue:request_exception",
  "issue:approve_exception",
  "issue:reject_exception",
  "issue:verify", // approve / reject / request-info on a corrective action
  "issue:close",
  "issue:reopen",
  "issue:reassign",
  "corrective_action:submit",
  "project:manage", // create/edit projects, manage members
  "location:propose",
  "location:verify",
] as const;

export type Action = (typeof ACTIONS)[number];

/**
 * Explicit per-role grants.
 *
 * Source rules from AGENTS.md, reproduced here so the mapping is auditable:
 *   - QC: "Create inspections, create issues, verify, close issues"
 *   - PIC: "Submit corrective actions, upload evidence"
 *   - Project Manager: "Monitoring only" (no mutation actions)
 *   - Admin: "Full system control"
 *   - "PIC cannot close issues" / "Only QC can close issues" — enforced by
 *      PIC simply never being granted issue:close below, AND by an explicit
 *      hard-coded check in src/actions/issues.ts as defense in depth.
 *
 * Exception-request workflow and verification-decision granularity are not
 * fully specified in AGENTS.md. Assumption made here (flag for review):
 * PIC can *request* an exception on an issue assigned to them; only QC/ADMIN
 * can approve or reject one.
 */
const PERMISSIONS: Record<Role, ReadonlyArray<Action>> = {
  QC: [
    "inspection:create",
    "finding:create",
    "finding:edit",
    "issue:create",
    "issue:triage",
    "issue:comment",
    "issue:verify",
    "issue:close",
    "issue:reopen",
    "issue:reassign",
    "issue:approve_exception",
    "issue:reject_exception",
    "location:propose",
  ],
  PIC: ["corrective_action:submit", "issue:comment", "issue:request_exception"],
  PROJECT_MANAGER: [], // monitoring only — read-only by design, no grants
  ADMIN: [
    "inspection:create",
    "finding:create",
    "finding:edit",
    "issue:create",
    "issue:triage",
    "issue:comment",
    "issue:request_exception",
    "issue:approve_exception",
    "issue:reject_exception",
    "location:propose",
    "issue:verify",
    "issue:close",
    "issue:reopen",
    "issue:reassign",
    "corrective_action:submit",
    "project:manage",
    "location:verify",
  ],
};

export function can(role: Role, action: Action): boolean {
  return PERMISSIONS[role]?.includes(action) ?? false;
}

export class PermissionError extends Error {
  constructor(role: Role, action: Action) {
    super(`Role "${role}" is not permitted to perform "${action}".`);
    this.name = "PermissionError";
  }
}

/** Throws PermissionError if the role lacks the action. Call this first thing in every server action. */
export function assertPermission(role: Role, action: Action): void {
  if (!can(role, action)) {
    throw new PermissionError(role, action);
  }
}
