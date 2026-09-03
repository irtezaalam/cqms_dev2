import { z } from "zod";

export const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(200),
  code: z
    .string()
    .trim()
    .min(2, "Project code must be at least 2 characters")
    .max(10, "Keep project codes short — they appear in every ID")
    .regex(/^[A-Z0-9]+$/, "Use uppercase letters and numbers only (e.g. GVT)"),
  description: z.string().trim().max(1000).optional(),
  // Location hierarchy tier labels — "configured during the creation of
  // every new project." Optional with sensible defaults (matching the
  // schema's own @default values) so a project can be created without
  // typing anything here if the defaults already fit.
  locationTier1Label: z.string().trim().min(1).max(50).default("Block"),
  locationTier2Label: z.string().trim().min(1).max(50).default("Floor"),
  locationTier3Label: z.string().trim().min(1).max(50).default("Zone"),
  locationTier4Label: z.string().trim().min(1).max(50).default("Room"),
});
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const addProjectMemberSchema = z.object({
  projectId: z.string().cuid(),
  email: z.string().trim().email(),
  role: z.enum(["QC", "PIC", "PROJECT_MANAGER", "ADMIN"]),
  trade: z.string().trim().max(100).optional(),
});
export type AddProjectMemberInput = z.infer<typeof addProjectMemberSchema>;
