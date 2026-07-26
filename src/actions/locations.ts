"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, requireProjectRole } from "@/lib/session";
import { parseInput } from "@/lib/parse-input";
import { assertValidNewNode, assertValidMove, assertValidCloneTargets } from "@/lib/location-tree";
import type { Prisma } from "@prisma/client";
import {
  createLocationNodeSchema,
  renameLocationNodeSchema,
  archiveLocationNodeSchema,
  unarchiveLocationNodeSchema,
  moveLocationNodeSchema,
  updateProjectLocationLabelsSchema,
  cloneLocationSubtreeSchema,
  type CreateLocationNodeInput,
  type RenameLocationNodeInput,
  type MoveLocationNodeInput,
  type UpdateProjectLocationLabelsInput,
  type CloneLocationSubtreeInput,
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

/**
 * Recursively copies sourceNodeId's ACTIVE children — and their children,
 * down to MAX_TIER — onto targetNodeId. Safe as genuine (not just
 * bounded-loop) recursion because the deepest possible tier is a hard
 * constant: from any given tier, there are at most 3 more levels below
 * it, so this can never run away regardless of how it's called.
 */
async function cloneChildrenInto(
  tx: Prisma.TransactionClient,
  sourceNodeId: string,
  targetNodeId: string,
  projectId: string
): Promise<number> {
  const children = await tx.locationNode.findMany({
    where: { parentId: sourceNodeId, isArchived: false },
  });

  let created = 0;
  for (const child of children) {
    const newChild = await tx.locationNode.create({
      data: { projectId, tier: child.tier, name: child.name, parentId: targetNodeId },
    });
    created += 1;
    created += await cloneChildrenInto(tx, child.id, newChild.id, projectId);
  }
  return created;
}

/**
 * "Multiple floors with the same exact layout... admin needs to input
 * manually all the same data for each floor." Clones a source node's
 * entire descendant structure onto one or more targets — existing empty
 * nodes, brand-new siblings created on the fly, or a mix of both in the
 * same call. Floors that differ from the template are simply left out of
 * both lists and built/edited normally.
 */
export async function cloneLocationSubtree(input: CloneLocationSubtreeInput) {
  const data = parseInput(cloneLocationSubtreeSchema, input);
  const user = await requireUser();
  assertCanManageLocations(user.role);

  const source = await prisma.locationNode.findUniqueOrThrow({ where: { id: data.sourceNodeId } });
  if (source.projectId !== data.projectId) {
    throw new Error("Source location does not belong to this project.");
  }

  // De-duplicate defensively — a duplicate id in the list would otherwise
  // pass the "is it empty" pre-check once, then get cloned into twice
  // inside the transaction, silently doubling that target's children.
  const existingTargetIds = Array.from(new Set(data.existingTargetIds));
  if (existingTargetIds.includes(source.id)) {
    throw new Error("A location can't be cloned onto itself.");
  }

  const existingTargets = existingTargetIds.length
    ? await prisma.locationNode.findMany({ where: { id: { in: existingTargetIds } } })
    : [];
  if (existingTargets.length !== existingTargetIds.length) {
    throw new Error("One or more selected target locations could not be found.");
  }

  assertValidCloneTargets({
    sourceTier: source.tier,
    sourceProjectId: source.projectId,
    targets: existingTargets.map((t) => ({ tier: t.tier, projectId: t.projectId })),
  });

  // Reject cloning onto a target that already has children — merging an
  // existing structure with a cloned one has ambiguous semantics (which
  // rooms belong to which layout?). The admin should archive/clear a
  // non-empty target first if they genuinely want to replace it wholesale.
  if (existingTargets.length > 0) {
    const childCounts = await prisma.locationNode.groupBy({
      by: ["parentId"],
      where: { parentId: { in: existingTargetIds }, isArchived: false },
      _count: { _all: true },
    });
    const nonEmptyIds = new Set(childCounts.filter((c) => c._count._all > 0).map((c) => c.parentId));
    if (nonEmptyIds.size > 0) {
      const names = existingTargets.filter((t) => nonEmptyIds.has(t.id)).map((t) => t.name);
      throw new Error(`These locations already have children and can't be cloned onto: ${names.join(", ")}.`);
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const targetNodeIds: string[] = [...existingTargetIds];
	const newTargetNames = data.newTargetNames ?? [];
    // New siblings are created under the SAME parent as source — the
    // natural reading of "more floors in the same tower" — at the same
    // tier as source.
    for (const name of newTargetNames) {
      const newSibling = await tx.locationNode.create({
        data: { projectId: data.projectId, tier: source.tier, name, parentId: source.parentId },
      });
      targetNodeIds.push(newSibling.id);
    }

    let nodesCreated = newTargetNames.length;
    for (const targetId of targetNodeIds) {
      nodesCreated += await cloneChildrenInto(tx, source.id, targetId, data.projectId);
    }

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "location.cloned",
        entityType: "LocationNode",
        entityId: source.id,
        metadata: { sourceName: source.name, targetCount: targetNodeIds.length, nodesCreated },
      },
    });

    return { targetCount: targetNodeIds.length, nodesCreated };
  });

  revalidatePath(`/projects/${data.projectId}/locations`);
  return result;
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
