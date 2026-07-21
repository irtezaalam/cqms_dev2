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
