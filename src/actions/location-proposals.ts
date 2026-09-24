"use server";

import {
    getProposedLocationTier,
    normalizeLocationName,
    proposalLabel,
} from "@/lib/location-proposals";
import { assertPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireProjectRole, requireUser } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const proposalIdSchema = z.object({ proposalId: z.string().cuid() });
const rejectSchema = proposalIdSchema.extend({
  reason: z.string().trim().min(3).max(500),
});
const editSchema = proposalIdSchema.extend({
  tier1Name: z.string().trim().max(100).optional(),
  tier2Name: z.string().trim().max(100).optional(),
  tier3Name: z.string().trim().max(100).optional(),
  tier4Name: z.string().trim().max(100).optional(),
});

export async function listPendingLocationProposals() {
  const user = await requireUser();
  assertPermission(user.role, "location:verify");
  return prisma.locationProposal.findMany({
    where: { status: "PENDING_VERIFICATION" },
    include: {
      project: { select: { id: true, name: true, code: true } },
      proposedBy: { select: { name: true, email: true } },
      _count: { select: { findings: true, issues: true } },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function rejectLocationProposal(input: {
  proposalId: string;
  reason: string;
}) {
  const data = rejectSchema.parse(input);
  const proposal = await prisma.locationProposal.findUniqueOrThrow({
    where: { id: data.proposalId },
  });
  const { user, role } = await requireProjectRole(proposal.projectId);
  assertPermission(role, "location:verify");

  const updated = await prisma.locationProposal.update({
    where: { id: proposal.id, status: "PENDING_VERIFICATION" },
    data: {
      status: "REJECTED",
      rejectionReason: data.reason,
      verifiedById: user.id,
      verifiedAt: new Date(),
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "location.proposal.rejected",
      entityType: "LocationProposal",
      entityId: proposal.id,
      metadata: { reason: data.reason },
    },
  });
  revalidatePath("/admin/location-proposals");
  return updated;
}

export async function editLocationProposal(input: z.infer<typeof editSchema>) {
  const data = editSchema.parse(input);
  const proposal = await prisma.locationProposal.findUniqueOrThrow({
    where: { id: data.proposalId },
  });
  const { user, role } = await requireProjectRole(proposal.projectId);
  assertPermission(role, "location:verify");

  const names = {
    tier1Name: data.tier1Name,
    tier2Name: data.tier2Name,
    tier3Name: data.tier3Name,
    tier4Name: data.tier4Name,
  };
  getProposedLocationTier(names);

  const updated = await prisma.locationProposal.update({
    where: { id: proposal.id, status: "PENDING_VERIFICATION" },
    data: {
      tier1Name: data.tier1Name || null,
      tier2Name: data.tier2Name || null,
      tier3Name: data.tier3Name || null,
      tier4Name: data.tier4Name || null,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "location.proposal.edited",
      entityType: "LocationProposal",
      entityId: proposal.id,
      metadata: {
        from: proposalLabel({
          tier1Name: proposal.tier1Name ?? undefined,
          tier2Name: proposal.tier2Name ?? undefined,
          tier3Name: proposal.tier3Name ?? undefined,
          tier4Name: proposal.tier4Name ?? undefined,
        }),
        to: proposalLabel(names),
      },
    },
  });
  revalidatePath("/admin/location-proposals");
  return updated;
}

export async function approveLocationProposal(input: { proposalId: string }) {
  const data = proposalIdSchema.parse(input);
  const proposal = await prisma.locationProposal.findUniqueOrThrow({
    where: { id: data.proposalId },
  });
  const { user, role } = await requireProjectRole(proposal.projectId);
  assertPermission(role, "location:verify");

  const approved = await prisma.$transaction(async (tx) => {
    let parentId: string | null = null;
    let approvedNodeId: string | null = null;
    let createdAny = false;
    const names = [
      proposal.tier1Name,
      proposal.tier2Name,
      proposal.tier3Name,
      proposal.tier4Name,
    ];

    for (const [index, rawName] of names.entries()) {
      if (!rawName) break;
      const tier = index + 1;
      const candidates: Array<{ id: string; name: string }> =
        await tx.locationNode.findMany({
          where: {
            projectId: proposal.projectId,
            tier,
            parentId,
            isArchived: false,
          },
          select: { id: true, name: true },
        });
      const existing: { id: string; name: string } | undefined =
        candidates.find(
          (candidate) =>
            normalizeLocationName(candidate.name) ===
            normalizeLocationName(rawName),
        );
      const node: { id: string } =
        existing ??
        (await tx.locationNode.create({
          data: {
            projectId: proposal.projectId,
            tier,
            name: rawName,
            parentId,
          },
        }));
      if (!existing) createdAny = true;
      parentId = node.id;
      approvedNodeId = node.id;
    }

    const result = await tx.locationProposal.update({
      where: { id: proposal.id, status: "PENDING_VERIFICATION" },
      data: {
        status: createdAny ? "APPROVED" : "MERGED",
        approvedLocationNodeId: approvedNodeId,
        verifiedById: user.id,
        verifiedAt: new Date(),
      },
    });

    await tx.finding.updateMany({
      where: { locationProposalId: proposal.id },
      data: { locationProposalId: null, locationNodeId: approvedNodeId },
    });
    await tx.issue.updateMany({
      where: { locationProposalId: proposal.id },
      data: { locationProposalId: null, locationNodeId: approvedNodeId },
    });
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "location.proposal.approved",
        entityType: "LocationProposal",
        entityId: proposal.id,
        metadata: { approvedLocationNodeId: approvedNodeId },
      },
    });
    return result;
  });

  revalidatePath("/admin/location-proposals");
  revalidatePath("/issues");
  return approved;
}
