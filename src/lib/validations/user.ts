import { z } from "zod";

export const createUserSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["QC", "PIC", "PROJECT_MANAGER", "ADMIN"]),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;
