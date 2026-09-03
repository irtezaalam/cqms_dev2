import { z } from "zod";

export const createInspectionSchema = z.object({
  projectId: z.string().cuid(),
  // Optional: naming an inspection before you've even looked at anything
  // is backwards for how a site visit actually goes — createInspection()
  // generates a sensible default from workType + today's date when this
  // is omitted (previously used building/floor/zone for the default, but
  // inspections no longer carry a location — see the Inspection model's
  // comment in schema.prisma).
  title: z.string().trim().min(3, "Title is too short").max(200).optional(),
  // Required: governs the mandatory location-tier depth for every issue
  // logged during this inspection — see minimumRequiredTier() in
  // src/lib/location-tree.ts.
  workType: z.enum(["FINISHING", "STRUCTURAL"]),
  scheduledAt: z.coerce.date().optional(),
});

export type CreateInspectionInput = z.infer<typeof createInspectionSchema>;

export const completeInspectionSchema = z.object({
  inspectionId: z.string().cuid(),
});
