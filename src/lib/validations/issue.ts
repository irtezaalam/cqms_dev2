import { z } from "zod";

export const verifyIssueSchema = z.object({
  issueId: z.string().cuid(),
  decision: z.enum(["APPROVE", "REJECT", "REQUEST_INFO"]),
  note: z.string().trim().max(2000).optional(),
});

export type VerifyIssueInput = z.infer<typeof verifyIssueSchema>;

export const closeIssueSchema = z.object({
  issueId: z.string().cuid(),
});

export const reopenIssueSchema = z.object({
  issueId: z.string().cuid(),
  reason: z.string().trim().min(3).max(1000),
});

export const requestExceptionSchema = z.object({
  issueId: z.string().cuid(),
  reason: z.string().trim().min(3, "Please explain why an exception is requested").max(2000),
});

export const decideExceptionSchema = z.object({
  issueId: z.string().cuid(),
  approve: z.boolean(),
  note: z.string().trim().max(2000).optional(),
});
