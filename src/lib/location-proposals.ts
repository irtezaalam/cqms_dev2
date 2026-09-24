import type { Prisma } from "@prisma/client";

export type ProposedLocationNames = {
  tier1Name?: string;
  tier2Name?: string;
  tier3Name?: string;
  tier4Name?: string;
};

export function normalizeLocationName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function getProposedLocationTier(
  names: ProposedLocationNames,
): number | null {
  const values = [
    names.tier1Name,
    names.tier2Name,
    names.tier3Name,
    names.tier4Name,
  ];
  let deepest = 0;
  for (const [index, value] of values.entries()) {
    if (value?.trim()) deepest = index + 1;
  }
  for (let index = 0; index < deepest; index += 1) {
    if (!values[index]?.trim())
      throw new Error(`Tier ${index + 1} is required before Tier ${deepest}.`);
  }
  return deepest || null;
}

export async function createLocationProposal(
  tx: Prisma.TransactionClient,
  params: {
    projectId: string;
    proposedById: string;
    names: ProposedLocationNames;
    locationDetail?: string;
  },
) {
  const tier = getProposedLocationTier(params.names);
  if (!tier) throw new Error("At least one location tier is required.");

  return tx.locationProposal.create({
    data: {
      projectId: params.projectId,
      proposedById: params.proposedById,
      tier1Name: params.names.tier1Name?.trim() || null,
      tier2Name: params.names.tier2Name?.trim() || null,
      tier3Name: params.names.tier3Name?.trim() || null,
      tier4Name: params.names.tier4Name?.trim() || null,
      locationDetail: params.locationDetail?.trim() || null,
    },
  });
}

export function proposalLabel(proposal: ProposedLocationNames): string {
  return [
    proposal.tier1Name,
    proposal.tier2Name,
    proposal.tier3Name,
    proposal.tier4Name,
  ]
    .filter(Boolean)
    .join(" → ");
}
