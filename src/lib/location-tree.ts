import type { InspectionWorkType } from "@prisma/client";

/**
 * Location hierarchy business rules — the single source of truth for
 * everything about the 4-tier structure, mirroring how issue-lifecycle.ts
 * centralizes the issue state machine rather than letting each caller
 * duplicate the rules.
 *
 * Tier depth is a hard-coded constant, not a configurable "how many tiers
 * do you want" setting — the spec is specifically a five-tier system
 * (4 dropdown tiers + 1 free-text), not an arbitrary-depth tree. Every
 * place in this codebase that assumes "at most 3 levels of parent-walking
 * resolves the full breadcrumb" depends on this constant staying 4.
 */
export const MAX_TIER = 4;
export const MIN_TIER = 1;

export class InvalidLocationTierError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidLocationTierError";
  }
}

/**
 * Validates a NEW node's tier + parent relationship before it's created.
 * Does not touch the database — pass in the parent's tier (or null if this
 * is meant to be a Tier 1 node) and this just checks the arithmetic.
 *
 * The core invariant enforced everywhere in this file: a node at tier N
 * must have a parent at exactly tier N-1 (or no parent at all if N === 1).
 * This is also what makes cycles structurally impossible for
 * moveLocationNode() below — a node can only ever be moved to a parent
 * exactly one tier above it, so it can never become its own ancestor.
 */
export function assertValidNewNode(tier: number, parentTier: number | null): void {
  if (!Number.isInteger(tier) || tier < MIN_TIER || tier > MAX_TIER) {
    throw new InvalidLocationTierError(`Tier must be an integer between ${MIN_TIER} and ${MAX_TIER}.`);
  }
  if (tier === MIN_TIER) {
    if (parentTier !== null) {
      throw new InvalidLocationTierError("A Tier 1 location cannot have a parent.");
    }
    return;
  }
  if (parentTier !== tier - 1) {
    throw new InvalidLocationTierError(
      `A Tier ${tier} location must have a Tier ${tier - 1} parent (got parent tier ${parentTier ?? "none"}).`
    );
  }
}

/**
 * Validates moving an EXISTING node to a new parent. Same underlying rule
 * as assertValidNewNode (new parent must be exactly one tier above), plus
 * two checks specific to moving rather than creating:
 *  - Tier 1 nodes can never be moved (there's nothing above them to
 *    reparent onto — "move" only makes sense for tiers 2-4).
 *  - The new parent must belong to the same project. Without this check,
 *    an admin could accidentally attach one project's location subtree
 *    onto a completely different project's hierarchy.
 */
export function assertValidMove(params: {
  nodeTier: number;
  nodeProjectId: string;
  newParentTier: number;
  newParentProjectId: string;
}): void {
  if (params.nodeTier === MIN_TIER) {
    throw new InvalidLocationTierError("Tier 1 locations cannot be moved — they have no parent tier to reassign.");
  }
  if (params.newParentProjectId !== params.nodeProjectId) {
    throw new InvalidLocationTierError("Cannot move a location to a parent in a different project.");
  }
  if (params.newParentTier !== params.nodeTier - 1) {
    throw new InvalidLocationTierError(
      `A Tier ${params.nodeTier} location must be moved under a Tier ${params.nodeTier - 1} parent.`
    );
  }
}

/**
 * The mandatory-tier-depth rule from the spec:
 *   FINISHING: Tier 1-4 mandatory (Tier 5 free text always optional).
 *   STRUCTURAL: only Tier 1+2 mandatory.
 * Expressed as "the selected node's own tier must be >= this minimum" —
 * this is exactly why Finding/Issue store a single locationNodeId for the
 * DEEPEST tier chosen rather than four separate tier columns: the rule
 * collapses to one integer comparison instead of reconciling four nullable
 * fields against each other.
 */
export function minimumRequiredTier(workType: InspectionWorkType): number {
  return workType === "FINISHING" ? MAX_TIER : 2;
}

export class LocationTierTooShallowError extends Error {
  constructor(workType: InspectionWorkType, selectedTier: number) {
    const required = minimumRequiredTier(workType);
    super(
      workType === "FINISHING"
        ? `Finishing-works issues require all four location tiers to be selected (only reached Tier ${selectedTier}).`
        : `Structural-works issues require at least Tier 1 and Tier 2 to be selected (only reached Tier ${selectedTier}).`
    );
    this.name = "LocationTierTooShallowError";
  }
}

/** Throws LocationTierTooShallowError if the selected node's tier doesn't meet the inspection's work-type minimum. */
export function assertLocationMeetsMinimumTier(workType: InspectionWorkType, selectedNodeTier: number): void {
  if (selectedNodeTier < minimumRequiredTier(workType)) {
    throw new LocationTierTooShallowError(workType, selectedNodeTier);
  }
}

/**
 * "Multiple floors with the same exact layout... admin needs to input
 * manually all the same data for each floor." Validates a batch clone:
 * every target must be at the same tier as the source (that's what makes
 * the source's children — which are one tier deeper — land at the right
 * depth under each target), and every target must belong to the same
 * project as the source. Does NOT check "is the target empty" here — that
 * requires a database read (how many children does it currently have),
 * which is the caller's job (cloneLocationSubtree in
 * src/actions/locations.ts), not this pure-arithmetic validator.
 */
export function assertValidCloneTargets(params: {
  sourceTier: number;
  sourceProjectId: string;
  targets: { tier: number; projectId: string }[];
}): void {
  if (params.sourceTier >= MAX_TIER) {
    throw new InvalidLocationTierError(`A Tier ${MAX_TIER} location has no children to clone.`);
  }
  for (const target of params.targets) {
    if (target.projectId !== params.sourceProjectId) {
      throw new InvalidLocationTierError("Cannot clone a location's structure onto a target in a different project.");
    }
    if (target.tier !== params.sourceTier) {
      throw new InvalidLocationTierError(
        `Clone targets must be Tier ${params.sourceTier}, same as the source (got Tier ${target.tier}).`
      );
    }
  }
}

export interface LocationBreadcrumbNode {
  id: string;
  tier: number;
  name: string;
  /**
   * Optional, not just nullable — Prisma's generated type for the deepest
   * level of a fixed-depth nested include (locationNodeWithAncestors in
   * src/lib/queries.ts, which stops at `parent: true` on the 4th level)
   * has no `.parent` KEY at all at that depth, not even a null one. An
   * object missing a key entirely only satisfies an optional property
   * (`parent?:`), not a required one — a required `parent: X | null`
   * would make Prisma's actual generated type fail to type-check here
   * even though the runtime value (undefined) behaves identically to null
   * in the while-loop walk below.
   */
  parent?: LocationBreadcrumbNode | null;
}

/**
 * Walks a node's `parent` chain (already loaded via a fixed-depth Prisma
 * `include`, never a runtime recursive query — see getIssueDetail() and
 * getInspectionDetail() in src/lib/queries.ts) into an ordered
 * Tier1 -> Tier2 -> ... array, and a display string.
 *
 * The fixed-depth include is safe specifically because MAX_TIER is a hard
 * constant (4): `include: { parent: { include: { parent: { include: {
 * parent: true } } } } }` always terminates after exactly 3 hops. If
 * MAX_TIER ever changed, every fixed-depth include in this codebase would
 * need updating too — there's no dynamic-depth handling anywhere.
 */
export function resolveLocationBreadcrumb(
  node: LocationBreadcrumbNode | null | undefined
): LocationBreadcrumbNode[] {
  const chain: LocationBreadcrumbNode[] = [];
  let current: LocationBreadcrumbNode | null | undefined = node;
  while (current) {
    chain.unshift(current);
    current = current.parent;
  }
  return chain;
}

/**
 * Converts a resolved node+ancestors into { tier1Id, tier2Id, tier3Id,
 * tier4Id } — the shape LocationPicker's initialChain prop expects to
 * pre-populate all four dropdowns at once. Used specifically for the
 * "sticky" default: the inspection page reads the most recently logged
 * finding's locationNode (already the deepest tier selected, with its
 * .parent chain loaded) and converts it here before passing it down.
 */
export function nodeToLocationChain(node: LocationBreadcrumbNode | null | undefined): {
  tier1Id?: string;
  tier2Id?: string;
  tier3Id?: string;
  tier4Id?: string;
} {
  const chain: Record<string, string> = {};
  for (const n of resolveLocationBreadcrumb(node)) {
    chain[`tier${n.tier}Id`] = n.id;
  }
  return chain;
}
