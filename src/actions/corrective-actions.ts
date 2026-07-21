"use server";
import { parseInput } from "@/lib/parse-input";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireProjectRole } from "@/lib/session";
import { assertPermission } from "@/lib/permissions";
import { assertIssueTransition, applyIssueStatusChange } from "@/lib/issue-lifecycle";
import { recordTimelineEvent } from "@/lib/timeline";
import {
  submitCorrectiveActionSchema,
  type SubmitCorrectiveActionInput,
} from "@/lib/validations/corrective-action";

/**
 * "PIC can submit multiple corrective actions per issue. Each submission
 * must include evidence (photos/documents). QC must verify before
 * closure." — evidenceUrls.min(1) in the zod schema enforces the evidence
 * requirement; the status transition to PENDING_VERIFICATION is what
 * forces the QC-verify step before the issue can ever reach CLOSED.
 */
export async function submitCorrectiveAction(input: SubmitCorrectiveActionInput) {
  const data = parseInput(submitCorrectiveActionSchema, input);

  const issue = await prisma.issue.findUniqueOrThrow({
    where: { id: data.issueId },
    select: { id: true, projectId: true, status: true, assignedPicId: true },
  });

  const { user, role } = await requireProjectRole(issue.projectId);
  assertPermission(role, "corrective_action:submit");

  if (role === "PIC" && issue.assignedPicId !== user.id) {
    throw new Error("You can only submit corrective actions for issues assigned to you.");
  }

  assertIssueTransition(issue.status, "PENDING_VERIFICATION", role);

  const correctiveAction = await prisma.$transaction(async (tx) => {
    const created = await tx.correctiveAction.create({
      data: {
        issueId: issue.id,
        submittedById: user.id,
        description: data.description,
        attachments: {
          create: data.evidenceUrls.map((url) => ({
            url,
            type: "PHOTO" as const,
            uploadedById: user.id,
          })),
        },
      },
      include: { attachments: true },
    });

    await applyIssueStatusChange(tx, { issueId: issue.id, from: issue.status, to: "PENDING_VERIFICATION" });

    await recordTimelineEvent(tx, {
      issueId: issue.id,
      type: "CORRECTIVE_ACTION_SUBMITTED",
      actorId: user.id,
      metadata: { correctiveActionId: created.id },
    });

    return created;
  });

  revalidatePath(`/issues/${issue.id}`);
  return correctiveAction;
}
