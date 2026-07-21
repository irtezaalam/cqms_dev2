"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, requireProjectRole } from "@/lib/session";
import { parseInput } from "@/lib/parse-input";
import { assertValidNewNode, assertValidMove } from "@/lib/location-tree";
import {
  createLocationNodeSchema,
  renameLocationNodeSchema,
  archiveLocationNodeSchema,
  unarchiveLocationNodeSchema,
  moveLocationNodeSchema,
  updateProjectLocationLabelsSchema,
  type CreateLocationNodeInput,
  type RenameLocationNodeInput,
  type MoveLocationNodeInput,
  type UpdateProjectLocationLabelsInput,
} from "@/lib/validations/location";

/**
 * "Users with permission to create or manage projects should be able to
 * modify the location hierarchy" — reuses the exact same Admin-only check
 * every other project-management action already uses (createProject,
 * archiveProject), rather than introducing a new permission tier.
 */
function assertCanManageLocations(role: string) {
  if (role !== "ADMIN") {
    throw new Error("Only an Admin can manage a project's location hierarchy.");
  }
}

export async function createLocationNode(input: CreateLocationNodeInput) {
  const data = parseInput(createLocationNodeSchema, input);
  const user = await requireUser();
  assertCanManageLocations(user.role);

  let parentTier: number | null = null;
  if (data.parentId) {
    const parent = await prisma.locationNode.findUniqueOrThrow({ where: { id: data.parentId } });
    if (parent.projectId !== data.projectId) {
      throw new Error("Parent location belongs to a different project.");
    }
    parentTier = parent.tier;
  }

  // Validates the tier/parent arithmetic (tier 1 = no parent, tier N = a
  // parent at exactly tier N-1) before touching the database.
  assertValidNewNode(data.tier, parentTier);

  const node = await prisma.locationNode.create({
    data: { projectId: data.projectId, tier: data.tier, name: data.name, parentId: data.parentId },
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "location.created",
      entityType: "LocationNode",
      entityId: node.id,
      metadata: { projectId: data.projectId, tier: data.tier, name: data.name },
    },
  });

  revalidatePath(`/projects/${data.projectId}/locations`);
  return node;
}

export async function renameLocationNode(input: RenameLocationNodeInput) {
  const data = parseInput(renameLocationNodeSchema, input);
  const user = await requireUser();
  assertCanManageLocations(user.role);

  const existing = await prisma.locationNode.findUniqueOrThrow({ where: { id: data.nodeId } });
  const node = await prisma.locationNode.update({ where: { id: data.nodeId }, data: { name: data.name } });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "location.renamed",
      entityType: "LocationNode",
      entityId: node.id,
      metadata: { from: existing.name, to: data.name },
    },
  });

  revalidatePath(`/projects/${existing.projectId}/locations`);
  return node;
}

/**
 * Soft-delete. Also archives every descendant — an archived Tier 1's
 * Tier 2/3/4 children shouldn't remain independently pickable once their
 * ancestor is retired. Tier depth is capped at 4, so this is at most 3
 * levels of recursion; walked with a plain loop rather than a recursive
 * SQL CTE since that's easy to get subtly wrong and impossible for me to
 * test against a live Postgres instance in this environment.
 */
export async function archiveLocationNode(input: { nodeId: string }) {
  const data = parseInput(archiveLocationNodeSchema, input);
  const user = await requireUser();
  assertCanManageLocations(user.role);

  const root = await prisma.locationNode.findUniqueOrThrow({ where: { id: data.nodeId } });

  const idsToArchive = [root.id];
  let frontier = [root.id];
  for (let depth = 0; depth < 3; depth++) {
    if (frontier.length === 0) break;
    const children = await prisma.locationNode.findMany({
      where: { parentId: { in: frontier } },
      select: { id: true },
    });
    if (children.length === 0) break;
    frontier = children.map((c) => c.id);
    idsToArchive.push(...frontier);
  }

  await prisma.$transaction([
    prisma.locationNode.updateMany({ where: { id: { in: idsToArchive } }, data: { isArchived: true } }),
    prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "location.archived",
        entityType: "LocationNode",
        entityId: root.id,
        metadata: { name: root.name, descendantsArchived: idsToArchive.length - 1 },
      },
    }),
  ]);

  revalidatePath(`/projects/${root.projectId}/locations`);
}

/**
 * Does NOT cascade to descendants or ancestors — if a parent is still
 * archived, its children simply won't appear as pickable options anyway
 * (the parent itself won't show up in the Tier N-1 dropdown), so there's
 * no inconsistent state to resolve by forcing a cascade here.
 */
export async function unarchiveLocationNode(input: { nodeId: string }) {
  const data = parseInput(unarchiveLocationNodeSchema, input);
  const user = await requireUser();
  assertCanManageLocations(user.role);

  const node = await prisma.locationNode.update({ where: { id: data.nodeId }, data: { isArchived: false } });

  await prisma.auditLog.create({
    data: { actorId: user.id, action: "location.unarchived", entityType: "LocationNode", entityId: node.id },
  });

  revalidatePath(`/projects/${node.projectId}/locations`);
  return node;
}

export async function moveLocationNode(input: MoveLocationNodeInput) {
  const data = parseInput(moveLocationNodeSchema, input);
  const user = await requireUser();
  assertCanManageLocations(user.role);

  const [node, newParent] = await Promise.all([
    prisma.locationNode.findUniqueOrThrow({ where: { id: data.nodeId } }),
    prisma.locationNode.findUniqueOrThrow({ where: { id: data.newParentId } }),
  ]);

  assertValidMove({
    nodeTier: node.tier,
    nodeProjectId: node.projectId,
    newParentTier: newParent.tier,
    newParentProjectId: newParent.projectId,
  });

  const updated = await prisma.locationNode.update({
    where: { id: data.nodeId },
    data: { parentId: data.newParentId },
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "location.moved",
      entityType: "LocationNode",
      entityId: node.id,
      metadata: { name: node.name, from: node.parentId, to: data.newParentId },
    },
  });

  revalidatePath(`/projects/${node.projectId}/locations`);
  return updated;
}

export async function updateProjectLocationLabels(input: UpdateProjectLocationLabelsInput) {
  const data = parseInput(updateProjectLocationLabelsSchema, input);
  const user = await requireUser();
  assertCanManageLocations(user.role);

  const project = await prisma.project.update({
    where: { id: data.projectId },
    data: {
      locationTier1Label: data.locationTier1Label,
      locationTier2Label: data.locationTier2Label,
      locationTier3Label: data.locationTier3Label,
      locationTier4Label: data.locationTier4Label,
    },
  });

  await prisma.auditLog.create({
    data: { actorId: user.id, action: "location.labels_updated", entityType: "Project", entityId: data.projectId },
  });

  revalidatePath(`/projects/${data.projectId}/locations`);
  revalidatePath(`/projects/${data.projectId}`);
  return project;
}

const getLocationChildrenSchema = z.object({
  projectId: z.string().cuid(),
  tier: z.number().int().min(1).max(4),
  parentId: z.string().cuid().nullable(),
});

/**
 * The cascading-dropdown data source — called directly from client code
 * (LocationPicker) every time a tier selection changes, rather than
 * prefetching a project's entire hierarchy up front. A large project
 * (many blocks x many floors x many rooms) could have thousands of Tier 4
 * nodes; fetching only the children of whatever was just selected keeps
 * every dropdown fast regardless of how large the overall tree grows —
 * important given AGENTS.md's "UI must prioritize speed over density" for
 * the QC's mobile capture flow.
 *
 * Technically a read, not a mutation, but still a "use server" action
 * (not a src/lib/queries.ts function) because it needs to be invoked from
 * a Client Component's onChange handler — Server Components can't respond
 * to client-side interaction the way an action can. Every "use server"
 * action is a publicly invokable endpoint regardless of which UI happens
 * to call it, so this still verifies project membership before returning
 * anything — without requireProjectRole() here, any authenticated user
 * could read any project's location names just by guessing a projectId,
 * the same class of isolation gap fixed elsewhere in this codebase.
 */
export async function getLocationChildren(params: { projectId: string; tier: number; parentId: string | null }) {
  const data = parseInput(getLocationChildrenSchema, params);
  await requireProjectRole(data.projectId);

  return prisma.locationNode.findMany({
    where: {
      projectId: data.projectId,
      tier: data.tier,
      parentId: data.parentId,
      isArchived: false,
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}
