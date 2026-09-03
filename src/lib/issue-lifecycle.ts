import type { IssueStatus, Role, Prisma } from "@prisma/client";

/**
 * Issue lifecycle state machine.
 *
 * AGENTS.md defines the optional exception states explicitly (Exception
 * Requested / Approved / Rejected) but does not spell out the full core
 * lifecycle. The core states below are the conventional minimum needed to
 * satisfy the rest of the spec (corrective action submission, QC
 * verification before closure, QC-only closure, reopen events in the
 * timeline):
 *
 *   OPEN ----------\
 *                    >-- submitCorrectiveAction (PIC) --> PENDING_VERIFICATION
 *   IN_PROGRESS ----/                                       |        |
 *   REOPENED -------/                          verify:approve(QC)    verify:reject/request_info(QC)
 *   EXCEPTION_REJECTED -/                                   |        |
 *                                                          CLOSED   IN_PROGRESS (PIC resubmits)
 *
 *   OPEN | IN_PROGRESS | REOPENED | EXCEPTION_REJECTED
 *     -- requestException(PIC/QC) --> EXCEPTION_REQUESTED
 *   EXCEPTION_REQUESTED -- decideException(QC) --> EXCEPTION_APPROVED | EXCEPTION_REJECTED
 *   EXCEPTION_APPROVED -- closeIssue(QC) --> CLOSED
 *   CLOSED -- reopenIssue(QC) --> REOPENED
 *
 * IN_PROGRESS specifically means "PIC must (re)submit a corrective action"
 * (reached after a rejected verification); OPEN means "no corrective
 * action has been submitted yet"; EXCEPTION_REJECTED means "the exception
 * route didn't work out, back to a normal corrective action". All four
 * accept the same next actions (submit a corrective action, or try an
 * exception again), which is why every action in src/actions/issues.ts and
 * src/actions/corrective-actions.ts checks the transition generically
 * against TRANSITIONS[currentStatus] rather than hard-coding a list of
 * "from" states — adding a new resting state that can reach
 * PENDING_VERIFICATION or EXCEPTION_REQUESTED only requires adding an edge
 * here, not touching every call site.
 *
 * This map is the single source of truth for "is this transition legal at
 * all". WHO may trigger a given transition is a *separate* check via
 * src/lib/permissions.ts inside each server action — a transition being in
 * this map does not by itself mean every role may perform it.
 */

type Transition = {
  to: IssueStatus;
  /** Roles allowed to perform this specific transition (ADMIN always implicitly allowed). */
  allowedRoles: Role[];
};

const TRANSITIONS: Record<IssueStatus, Transition[]> = {
  OPEN: [
    { to: "PENDING_VERIFICATION", allowedRoles: ["PIC"] },
    { to: "EXCEPTION_REQUESTED", allowedRoles: ["PIC", "QC"] },
  ],
  IN_PROGRESS: [
    { to: "PENDING_VERIFICATION", allowedRoles: ["PIC"] },
    { to: "EXCEPTION_REQUESTED", allowedRoles: ["PIC", "QC"] },
  ],
  PENDING_VERIFICATION: [
    { to: "CLOSED", allowedRoles: ["QC"] }, // verification decision: APPROVE
    { to: "IN_PROGRESS", allowedRoles: ["QC"] }, // verification decision: REJECT or REQUEST_INFO
  ],
  EXCEPTION_REQUESTED: [
    { to: "EXCEPTION_APPROVED", allowedRoles: ["QC"] },
    { to: "EXCEPTION_REJECTED", allowedRoles: ["QC"] },
  ],
  EXCEPTION_APPROVED: [{ to: "CLOSED", allowedRoles: ["QC"] }],
  // Reachable via submitCorrectiveAction (-> PENDING_VERIFICATION) or
  // requestException (-> EXCEPTION_REQUESTED again) — see note above.
  EXCEPTION_REJECTED: [
    { to: "PENDING_VERIFICATION", allowedRoles: ["PIC"] },
    { to: "EXCEPTION_REQUESTED", allowedRoles: ["PIC", "QC"] },
  ],
  CLOSED: [{ to: "REOPENED", allowedRoles: ["QC"] }],
  REOPENED: [
    { to: "PENDING_VERIFICATION", allowedRoles: ["PIC"] },
    { to: "EXCEPTION_REQUESTED", allowedRoles: ["PIC", "QC"] },
  ],
};

export class InvalidIssueTransitionError extends Error {
  constructor(from: IssueStatus, to: IssueStatus) {
    super(`Issue cannot transition from "${from}" to "${to}".`);
    this.name = "InvalidIssueTransitionError";
  }
}

export class IssueTransitionNotAllowedError extends Error {
  constructor(from: IssueStatus, to: IssueStatus, role: Role) {
    super(`Role "${role}" may not transition an issue from "${from}" to "${to}".`);
    this.name = "IssueTransitionNotAllowedError";
  }
}

export function getAllowedNextStatuses(from: IssueStatus): IssueStatus[] {
  return TRANSITIONS[from].map((t) => t.to);
}

/**
 * Validates and authorizes a status transition. Throws if the transition is
 * structurally invalid OR if the role isn't allowed to perform it. ADMIN
 * bypasses the role check (but not the structural one — even Admin can't
 * skip states).
 */
export function assertIssueTransition(from: IssueStatus, to: IssueStatus, role: Role): void {
  const transition = TRANSITIONS[from].find((t) => t.to === to);
  if (!transition) {
    throw new InvalidIssueTransitionError(from, to);
  }
  if (role !== "ADMIN" && !transition.allowedRoles.includes(role)) {
    throw new IssueTransitionNotAllowedError(from, to, role);
  }
}

/** "Only QC can close issues" — explicit, redundant check used in src/actions/issues.ts. */
export function assertCanClose(role: Role): void {
  if (role !== "QC" && role !== "ADMIN") {
    throw new Error('Only QC (or ADMIN) can close issues. PIC cannot close issues.');
  }
}

export class ConcurrentModificationError extends Error {
  constructor() {
    super("This issue was just updated by someone else. Refresh the page and try again.");
    this.name = "ConcurrentModificationError";
  }
}

/**
 * Writes an issue's status change guarded by the status it was read at.
 *
 * Every action in src/actions/issues.ts and src/actions/corrective-actions.ts
 * follows the same shape: read the issue, run assertIssueTransition() against
 * the status it just read, then write the new status in a transaction. But
 * nothing locks the row between that read and that write — two QC users
 * approving the same PENDING_VERIFICATION issue at the same moment would
 * both pass the transition check (both read the same starting status) and
 * both write, double-firing timeline events, notifications, and audit logs
 * for what should be a single state change.
 *
 * Using updateMany with `status: expectedFrom` in the WHERE clause makes
 * Postgres itself the arbiter: only the request that's still looking at the
 * current row state gets to update it. The loser's updateMany matches zero
 * rows, and this throws instead of silently doing nothing or proceeding to
 * write timeline/notification side effects for a change that didn't happen.
 */
export async function applyIssueStatusChange(
  tx: Prisma.TransactionClient,
  params: {
    issueId: string;
    from: IssueStatus;
    to: IssueStatus;
    extraData?: Omit<Prisma.IssueUpdateManyMutationInput, "status">;
  }
): Promise<void> {
  const result = await tx.issue.updateMany({
    where: { id: params.issueId, status: params.from },
    data: { status: params.to, ...(params.extraData ?? {}) },
  });
  if (result.count !== 1) {
    throw new ConcurrentModificationError();
  }
}
