import { z } from "zod";

export const createLocationNodeSchema = z.object({
  projectId: z.string().cuid(),
  tier: z.number().int().min(1).max(4),
  name: z.string().trim().min(1, "Name is required").max(100),
  /** null only valid when tier === 1 — enforced in assertValidNewNode(), not here. */
  parentId: z.string().cuid().optional(),
});
export type CreateLocationNodeInput = z.infer<typeof createLocationNodeSchema>;

export const renameLocationNodeSchema = z.object({
  nodeId: z.string().cuid(),
  name: z.string().trim().min(1, "Name is required").max(100),
});
export type RenameLocationNodeInput = z.infer<typeof renameLocationNodeSchema>;

export const archiveLocationNodeSchema = z.object({
  nodeId: z.string().cuid(),
});

export const unarchiveLocationNodeSchema = z.object({
  nodeId: z.string().cuid(),
});

export const moveLocationNodeSchema = z.object({
  nodeId: z.string().cuid(),
  newParentId: z.string().cuid(),
});
export type MoveLocationNodeInput = z.infer<typeof moveLocationNodeSchema>;

export const updateProjectLocationLabelsSchema = z.object({
  projectId: z.string().cuid(),
  locationTier1Label: z.string().trim().min(1).max(50),
  locationTier2Label: z.string().trim().min(1).max(50),
  locationTier3Label: z.string().trim().min(1).max(50),
  locationTier4Label: z.string().trim().min(1).max(50),
});
export type UpdateProjectLocationLabelsInput = z.infer<typeof updateProjectLocationLabelsSchema>;

/**
 * "Multiple floors with the same exact layout but some in the middle
 * could have a difference." existingTargetIds covers floors that already
 * exist as empty nodes (clone straight onto them); newTargetNames covers
 * floors that don't exist yet (create each as a new sibling of the
 * source, under the source's own parent, then clone onto it) — both can
 * be used together in the same call. Floors that differ are simply left
 * out of both lists and edited normally afterward.
 */
export const cloneLocationSubtreeSchema = z
  .object({
    projectId: z.string().cuid(),
    sourceNodeId: z.string().cuid(),
    existingTargetIds: z.array(z.string().cuid()).max(200).default([]),
    newTargetNames: z.array(z.string().trim().min(1).max(100)).max(200).default([]),
  })
  .refine((d) => d.existingTargetIds.length + d.newTargetNames.length > 0, {
    message: "Select at least one existing location or enter at least one new name to clone onto.",
    path: ["existingTargetIds"],
  });
export type CloneLocationSubtreeInput = z.infer<typeof cloneLocationSubtreeSchema>;
