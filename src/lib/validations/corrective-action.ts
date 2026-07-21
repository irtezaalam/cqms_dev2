import { z } from "zod";

export const submitCorrectiveActionSchema = z.object({
  issueId: z.string().cuid(),
  description: z.string().trim().min(3, "Description is too short").max(2000),
  evidenceUrls: z.array(z.string().url()).min(1, "At least one piece of evidence is required").max(20),
});

export type SubmitCorrectiveActionInput = z.infer<typeof submitCorrectiveActionSchema>;
