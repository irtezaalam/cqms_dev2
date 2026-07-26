import { z } from "zod";

export const createUserSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["QC", "PIC", "PROJECT_MANAGER", "ADMIN"]),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

/**
 * Fix: creating a user and staffing a project used to be two fully
 * disconnected flows — createUser() only ever touched the User table,
 * with no way to also assign the new account to a project in the same
 * step. Reuses the single `role` value for both the new user's global
 * User.role and their ProjectMember.role on this specific project —
 * staffing a brand-new person for one project is the case where those
 * two are almost always the same thing, and this form doesn't need a
 * second role selector to cover the rare case where they'd differ (that
 * can still be changed afterward on the project page).
 */
export const createUserAndAddToProjectSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["QC", "PIC", "PROJECT_MANAGER", "ADMIN"]),
  projectId: z.string().cuid(),
  trade: z.string().trim().max(100).optional(),
});
export type CreateUserAndAddToProjectInput = z.infer<typeof createUserAndAddToProjectSchema>;
