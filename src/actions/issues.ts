"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireProjectRole } from "@/lib/session";
import { assertPermission } from "@/lib/permissions";
import { assertIssueTransition, assertCanClose, applyIssueStatusChange } from "@/lib/issue-lifecycle";
import { recordTimelineEvent } from "@/lib/timeline";
import { recordAuditLog } from "@/lib/audit";
import { notifyUser } from "@/lib/notifications";
import { parseInput } from "@/lib/parse-input";
import {
  verifyIssueSchema,
  closeIssueSchema,
  reopenIssueSchema,
  requestExceptionSchema,
  decideExceptionSchema,
  type VerifyIssueInput,
} from "@/lib/validations/issue";
import { triageIssueSchema, type TriageIssueInput } from "@/lib/validations/finding";
import { z } from "zod";

async function loadIssueOrThrow(issueId: string) {
  return prisma.issue.findUniqueOrThrow({
    where: { id: issueId },
    select: { id: true, number: true, projectId: true, status: true, assignedPicId: true },
  });
}

/**
 * Fills in severity/PIC/due-date on an issue that was logged without them
 * (see logFindingSchema). Deliberately re-callable, not one-shot — picking
 * the wrong severity or PIC in a hurry is corrected by triaging again,
 * rather than needing a separate "edit" feature for this specific case.
 * Doesn't touch Issue.status: triage completeness and the corrective-
 * action lifecycle are orthogonal concerns.
 */
export async function triageIssue(input: TriageIssueInput) {
  const data = parseInput(triageIssueSchema, input);
  const issue = await loadIssueOrThrow(data.issueId);
  const { user, role } = await requireProjectRole(issue.projectId);
  assertPermission(role, "issue:triage");

  const picMembership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId: issue.projectId, userId: data.assignedPicId } },
    select: { role: true },
  });
  if (!picMembership || picMembership.role !== "PIC") {
    throw new Error("The assigned user is not a PIC on this project.");
  }

  // Notify whenever the assigned PIC actually changes — covers both the
  // first assignment AND a correction (re-triaging to a different PIC
  // after picking the wrong one in a hurry). Checking only "was previously
  // null" would miss the correction case: the new PIC would never be told
  // they're now assigned.
  const picChanged = issue.assignedPicId !== data.assignedPicId;

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({
      where: { id: issue.id },
      data: { severity: data.severity, assignedPicId: data.assignedPicId, dueDate: data.dueDate },
    });

    await recordTimelineEvent(tx, {
      issueId: issue.id,
      type: "ISSUE_TRIAGED",
      actorId: user.id,
      metadata: { severity: data.severity },
    });

    if (picChanged) {
      await notifyUser(tx, {
        userId: data.assignedPicId,
        type: "ISSUE_ASSIGNED",
        message: `You were assigned issue ${issue.number}`,
        link: `/issues/${issue.id}`,
      });
    }
  });

  revalidatePath(`/issues/${issue.id}`);
  revalidatePath("/issues");
}

/**
 * QC verification decision on a corrective action.
 * APPROVE -> CLOSED (closedAt set). REJECT / REQUEST_INFO -> IN_PROGRESS,
 * sending the issue back to the PIC. "Only QC can close issues" — the
 * APPROVE branch is the normal path to CLOSED, and is gated identically to
 * every other QC-only transition via the lifecycle map + assertCanClose().
 */
export async function verifyIssue(input: VerifyIssueInput) {
  const data = parseInput(verifyIssueSchema, input);
  const issue = await loadIssueOrThrow(data.issueId);
  const { user, role } = await requireProjectRole(issue.projectId);
  assertPermission(role, "issue:verify");

  const to = data.decision === "APPROVE" ? "CLOSED" : "IN_PROGRESS";
  if (to === "CLOSED") assertCanClose(role);
  assertIssueTransition(issue.status, to, role);

  await prisma.$transaction(async (tx) => {
    await applyIssueStatusChange(tx, {
      issueId: issue.id,
      from: issue.status,
      to,
      extraData: { closedAt: to === "CLOSED" ? new Date() : null },
    });

    /**
     * Bug fix: CorrectiveAction.status was defined in the schema and
     * rendered in the UI (src/components/corrective-actions/corrective-action-list.tsx)
     * but nothing ever wrote VERIFIED or REJECTED to it — every corrective
     * action stayed "SUBMITTED" forever, even on a closed issue. The most
     * recently submitted corrective action for this issue is the one this
     * verification decision is about (it's what put the issue into
     * PENDING_VERIFICATION in the first place).
     *
     * REQUEST_INFO is mapped to REJECTED rather than adding a fourth enum
     * value: in this lifecycle both REJECT and REQUEST_INFO send the issue
     * back to IN_PROGRESS and require the PIC to submit again, so they're
     * functionally identical for the corrective action's own status.
     */
    const latestCorrectiveAction = await tx.correctiveAction.findFirst({
      where: { issueId: issue.id },
      orderBy: { createdAt: "desc" },
    });
    if (latestCorrectiveAction) {
      await tx.correctiveAction.update({
        where: { id: latestCorrectiveAction.id },
        data: { status: data.decision === "APPROVE" ? "VERIFIED" : "REJECTED" },
      });
    }

    await recordTimelineEvent(tx, {
      issueId: issue.id,
      type: "VERIFICATION_COMPLETED",
      actorId: user.id,
      metadata: { decision: data.decision, note: data.note ?? null },
    });

    if (to === "CLOSED") {
      await recordTimelineEvent(tx, {
        issueId: issue.id,
        type: "ISSUE_CLOSED",
        actorId: user.id,
      });
      await recordAuditLog(tx, {
        actorId: user.id,
        action: "issue.closed",
        entityType: "Issue",
        entityId: issue.id,
        metadata: { via: "verification" },
      });
    } else {
      // Fix 4 follow-through: the QC note is now required in the UI for
      // REJECT/REQUEST_INFO (see IssueActions), so it's meaningful to
      // include directly in the notification text — the PIC sees actual
      // feedback in the bell dropdown, not just a generic "needs more work."
      const decisionLabel = data.decision === "REJECT" ? "rejected" : "needs more info";
      const notePreview = data.note ? `: "${data.note.slice(0, 80)}${data.note.length > 80 ? "…" : ""}"` : "";
      if (issue.assignedPicId) {
        await notifyUser(tx, {
          userId: issue.assignedPicId,
          type: "VERIFICATION_COMPLETED",
          message: `Issue ${issue.number} ${decisionLabel}${notePreview}`,
          link: `/issues/${issue.id}`,
        });
      }
    }
  });

  revalidatePath(`/issues/${issue.id}`);
}

/**
 * Direct closure path for an issue that reached CLOSED via an approved
 * exception rather than a verified corrective action.
 *
 * "PIC cannot close issues" / "Only QC can close issues" — enforced twice:
 * once via the permission grant (PIC never has issue:close) and once via
 * the hard-coded assertCanClose() check, as defense in depth on the single
 * most important rule in the spec.
 *
 * IMPORTANT: this is intentionally narrower than "any transition into
 * CLOSED that the lifecycle map allows". PENDING_VERIFICATION can also
 * reach CLOSED, but only via verifyIssue()'s APPROVE decision, which
 * records a VERIFICATION_COMPLETED event first — "QC must verify before
 * closure". Without this explicit guard, closeIssue() would structurally
 * satisfy assertIssueTransition() for a PENDING_VERIFICATION issue too
 * (it's the same lifecycle-map edge) and let QC skip that verification
 * step entirely. So closeIssue() only ever fires from EXCEPTION_APPROVED.
 */
export async function closeIssue(input: z.infer<typeof closeIssueSchema>) {
  const data = parseInput(closeIssueSchema, input);
  const issue = await loadIssueOrThrow(data.issueId);
  const { user, role } = await requireProjectRole(issue.projectId);
  assertPermission(role, "issue:close");
  assertCanClose(role);

  if (issue.status !== "EXCEPTION_APPROVED") {
    throw new Error(
      'closeIssue() only applies to issues with an approved exception. ' +
        'An issue awaiting corrective-action verification must be closed via verifyIssue({ decision: "APPROVE" }).'
    );
  }
  assertIssueTransition(issue.status, "CLOSED", role);

  await prisma.$transaction(async (tx) => {
    await applyIssueStatusChange(tx, {
      issueId: issue.id,
      from: issue.status,
      to: "CLOSED",
      extraData: { closedAt: new Date() },
    });
    await recordTimelineEvent(tx, {
      issueId: issue.id,
      type: "ISSUE_CLOSED",
      actorId: user.id,
    });
    await recordAuditLog(tx, {
      actorId: user.id,
      action: "issue.closed",
      entityType: "Issue",
      entityId: issue.id,
      metadata: { via: "exception" },
    });
  });

  revalidatePath(`/issues/${issue.id}`);
}

export async function reopenIssue(input: z.infer<typeof reopenIssueSchema>) {
  const data = parseInput(reopenIssueSchema, input);
  const issue = await loadIssueOrThrow(data.issueId);
  const { user, role } = await requireProjectRole(issue.projectId);
  assertPermission(role, "issue:reopen");
  assertIssueTransition(issue.status, "REOPENED", role);

  await prisma.$transaction(async (tx) => {
    await applyIssueStatusChange(tx, {
      issueId: issue.id,
      from: issue.status,
      to: "REOPENED",
      extraData: { closedAt: null },
    });
    await recordTimelineEvent(tx, {
      issueId: issue.id,
      type: "ISSUE_REOPENED",
      actorId: user.id,
      metadata: { reason: data.reason },
    });
  });

  revalidatePath(`/issues/${issue.id}`);
}

/**
 * Assumption (not fully specified in AGENTS.md): a PIC may request an
 * exception on an issue assigned to them; QC may request one on behalf of
 * a PIC too. Only QC/Admin can approve or reject it (decideException below).
 */
export async function requestException(input: z.infer<typeof requestExceptionSchema>) {
  const data = parseInput(requestExceptionSchema, input);
  const issue = await loadIssueOrThrow(data.issueId);
  const { user, role } = await requireProjectRole(issue.projectId);
  assertPermission(role, "issue:request_exception");

  if (role === "PIC" && issue.assignedPicId !== user.id) {
    throw new Error("You can only request an exception on issues assigned to you.");
  }

  assertIssueTransition(issue.status, "EXCEPTION_REQUESTED", role);

  await prisma.$transaction(async (tx) => {
    await applyIssueStatusChange(tx, { issueId: issue.id, from: issue.status, to: "EXCEPTION_REQUESTED" });
    await recordTimelineEvent(tx, {
      issueId: issue.id,
      type: "EXCEPTION_REQUESTED",
      actorId: user.id,
      metadata: { reason: data.reason },
    });
  });

  revalidatePath(`/issues/${issue.id}`);
}

export async function decideException(input: z.infer<typeof decideExceptionSchema>) {
  const data = parseInput(decideExceptionSchema, input);
  const issue = await loadIssueOrThrow(data.issueId);
  const { user, role } = await requireProjectRole(issue.projectId);
  assertPermission(role, data.approve ? "issue:approve_exception" : "issue:reject_exception");

  const to = data.approve ? "EXCEPTION_APPROVED" : "EXCEPTION_REJECTED";
  assertIssueTransition(issue.status, to, role);

  await prisma.$transaction(async (tx) => {
    await applyIssueStatusChange(tx, { issueId: issue.id, from: issue.status, to });
    await recordTimelineEvent(tx, {
      issueId: issue.id,
      type: data.approve ? "EXCEPTION_APPROVED" : "EXCEPTION_REJECTED",
      actorId: user.id,
      metadata: { note: data.note ?? null },
    });
  });

  revalidatePath(`/issues/${issue.id}`);
}

const reassignSchema = z.object({
  issueId: z.string().cuid(),
  newPicId: z.string().cuid(),
});

export async function reassignPic(input: z.infer<typeof reassignSchema>) {
  const data = parseInput(reassignSchema, input);
  const issue = await loadIssueOrThrow(data.issueId);
  const { user, role } = await requireProjectRole(issue.projectId);
  assertPermission(role, "issue:reassign");

  const picMembership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId: issue.projectId, userId: data.newPicId } },
    select: { role: true },
  });
  if (!picMembership || picMembership.role !== "PIC") {
    throw new Error("The selected user is not a PIC on this project.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({ where: { id: issue.id }, data: { assignedPicId: data.newPicId } });
    await recordTimelineEvent(tx, {
      issueId: issue.id,
      type: "ASSIGNMENT_CHANGED",
      actorId: user.id,
      metadata: { from: issue.assignedPicId, to: data.newPicId },
    });
    await notifyUser(tx, {
      userId: data.newPicId,
      type: "ISSUE_ASSIGNED",
      message: `You were assigned an issue.`,
      link: `/issues/${issue.id}`,
    });
  });

  revalidatePath(`/issues/${issue.id}`);
}
