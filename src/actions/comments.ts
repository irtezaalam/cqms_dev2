"use server";
import { parseInput } from "@/lib/parse-input";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireProjectRole } from "@/lib/session";
import { assertPermission } from "@/lib/permissions";
import { recordTimelineEvent } from "@/lib/timeline";
import { createCommentSchema, type CreateCommentInput } from "@/lib/validations/comment";

/**
 * "Comments system — every issue must include a discussion thread... All
 * comments must appear in timeline." The comment row and its
 * COMMENT_ADDED timeline event are written in one transaction so neither
 * can exist without the other.
 */
export async function addComment(input: CreateCommentInput) {
  const data = parseInput(createCommentSchema, input);

  const issue = await prisma.issue.findUniqueOrThrow({
    where: { id: data.issueId },
    select: { id: true, projectId: true },
  });

  const { user, role } = await requireProjectRole(issue.projectId);
  assertPermission(role, "issue:comment");

  const comment = await prisma.$transaction(async (tx) => {
    const created = await tx.comment.create({
      data: {
        issueId: issue.id,
        authorId: user.id,
        body: data.body,
        attachments: {
          create: (data.attachmentUrls ?? []).map((url) => ({
            url,
            type: "DOCUMENT" as const,
            uploadedById: user.id,
          })),
        },
      },
      include: { attachments: true, author: true },
    });

    await recordTimelineEvent(tx, {
      issueId: issue.id,
      type: "COMMENT_ADDED",
      actorId: user.id,
      metadata: { commentId: created.id },
    });

    return created;
  });

  revalidatePath(`/issues/${issue.id}`);
  return comment;
}
