import { z } from "zod";

export const createCommentSchema = z.object({
  issueId: z.string().cuid(),
  body: z.string().trim().min(1, "Comment cannot be empty").max(4000),
  attachmentUrls: z.array(z.string().url()).max(10).default([]),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
