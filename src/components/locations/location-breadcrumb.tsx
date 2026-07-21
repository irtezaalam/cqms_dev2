interface LocationNodeLike {
  id: string;
  tier: number;
  name: string;
  /**
   * Optional, not just nullable — Prisma's generated type for the deepest
   * level of the fixed-depth nested include (locationNodeWithAncestors in
   * src/lib/queries.ts) has no `.parent` KEY at all at that depth, not
   * even a null one. A required `parent: X | null` would make that actual
   * generated type fail to structurally match this interface.
   */
  parent?: LocationNodeLike | null;
}

/**
 * Resolves and renders a locationNode's ancestor chain — "Block A / Floor
 * 3 / Zone B / Room 12" — plus the optional Tier 5 free-text detail. Pure
 * display logic mirroring resolveLocationBreadcrumb() in
 * src/lib/location-tree.ts, kept as a plain function (not importing that
 * one directly) since this operates on Prisma's generated node shape with
 * a possibly-undefined `parent`, not the library's more general interface.
 */
export function LocationBreadcrumb({
  node,
  detail,
  className,
}: {
  node: LocationNodeLike | null | undefined;
  detail?: string | null;
  className?: string;
}) {
  if (!node) {
    return <span className={className}>No location</span>;
  }

  const chain: string[] = [];
  let current: LocationNodeLike | null | undefined = node;
  while (current) {
    chain.unshift(current.name);
    current = current.parent;
  }

  return (
    <span className={className}>
      {chain.join(" / ")}
      {detail ? ` — ${detail}` : ""}
    </span>
  );
}
