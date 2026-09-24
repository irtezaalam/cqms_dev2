import { recordAuditLog } from "@/lib/audit";
import { notifyUser } from "@/lib/notifications";
import { nextNumber } from "@/lib/numbering";
import { recordTimelineEvent } from "@/lib/timeline";
import type {
    AccountableDepartment,
    IssueSeverity,
    Prisma,
    RootCause,
} from "@prisma/client";

/**
 * Core "create an Issue row" logic: atomic numbering, the row itself, a
 * timeline event, an audit log entry, and (when a PIC was actually
 * assigned at capture time) a notification — all in the caller's
 * transaction.
 *
 * severity/assignedPicId/dueDate are optional — see the comment on
 * logFindingSchema (src/lib/validations/finding.ts) for why a QC isn't
 * forced to decide these mid-walk. An issue created without them needs
 * triage; see triageIssue() in src/actions/issues.ts.
 *
 * Previously this lived inline inside a standalone createIssue() server
 * action (src/actions/issues.ts) that took projectId/inspectionId/findingId
 * as independent client-supplied fields and had to cross-check they
 * actually belonged together. That action is gone now — the only way to
 * create an Issue is via logFinding() (src/actions/findings.ts), which
 * always derives projectId/inspectionId from a freshly-looked-up
 * Inspection row and a Finding it just created in the same transaction, so
 * there's no client-supplied ID to mismatch in the first place. This
 * helper is intentionally "dumb": it trusts its caller to have already
 * resolved and validated every field.
 */
export async function createIssueRecord(
  tx: Prisma.TransactionClient,
  params: {
    projectId: string;
    inspectionId: string;
    findingId: string;
    category: string;
    severity?: IssueSeverity;
    locationNodeId?: string;
    locationProposalId?: string;
    locationDetail?: string;
    rootCause?: RootCause;
    rootCauseOther?: string;
    accountableDepartment?: AccountableDepartment;
    accountableDepartmentOther?: string;
    assignedPicId?: string;
    dueDate?: Date;
    actorId: string;
  },
) {
  const number = await nextNumber(tx, params.projectId, "ISSUE");

  const created = await tx.issue.create({
    data: {
      number,
      projectId: params.projectId,
      inspectionId: params.inspectionId,
      findingId: params.findingId,
      category: params.category,
      severity: params.severity,
      locationNodeId: params.locationNodeId,
      locationProposalId: params.locationProposalId,
      locationDetail: params.locationDetail,
      // persisted root cause / accountable department
      rootCause: params.rootCause ?? "N_A",
      rootCauseOther:
        params.rootCause === "OTHER"
          ? params.rootCauseOther?.trim() || null
          : null,
      accountableDepartment: params.accountableDepartment ?? "N_A",
      accountableDepartmentOther:
        params.accountableDepartment === "OTHER"
          ? params.accountableDepartmentOther?.trim() || null
          : null,
      assignedPicId: params.assignedPicId,
      dueDate: params.dueDate,
      status: "OPEN",
    },
  });

  const needsTriage =
    !params.severity || !params.assignedPicId || !params.dueDate;

  await recordTimelineEvent(tx, {
    issueId: created.id,
    type: "ISSUE_CREATED",
    actorId: params.actorId,
    metadata: {
      category: params.category,
      severity: params.severity ?? null,
      needsTriage,
      rootCause: params.rootCause ?? null,
      rootCauseOther:
        params.rootCause === "OTHER" ? (params.rootCauseOther ?? null) : null,
      accountableDepartment: params.accountableDepartment ?? null,
      accountableDepartmentOther:
        params.accountableDepartment === "OTHER"
          ? (params.accountableDepartmentOther ?? null)
          : null,
    },
  });

  await recordAuditLog(tx, {
    actorId: params.actorId,
    action: "issue.created",
    entityType: "Issue",
    entityId: created.id,
    metadata: {
      number,
      severity: params.severity ?? null,
      needsTriage,
      rootCause: params.rootCause ?? null,
      rootCauseOther:
        params.rootCause === "OTHER" ? (params.rootCauseOther ?? null) : null,
      accountableDepartment: params.accountableDepartment ?? null,
      accountableDepartmentOther:
        params.accountableDepartment === "OTHER"
          ? (params.accountableDepartmentOther ?? null)
          : null,
    },
  });

  // Only notify if a PIC actually exists yet to notify — untriaged issues
  // have no one assigned, so there's no one to tell.
  if (params.assignedPicId) {
    await notifyUser(tx, {
      userId: params.assignedPicId,
      type: "ISSUE_ASSIGNED",
      message: `You were assigned issue ${number}: ${params.category}`,
      link: `/issues/${created.id}`,
    });
  }

  return created;
}
