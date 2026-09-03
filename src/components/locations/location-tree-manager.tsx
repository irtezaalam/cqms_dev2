import { AddLocationNodeForm } from "@/components/locations/add-location-node-form";
import { CloneLocationForm } from "@/components/locations/clone-location-form";
import { LocationNodeRow, type LocationNodeRowData } from "@/components/locations/location-node-row";
import { Card, CardHeader, CardBody } from "@/components/ui/card";

export interface RawLocationNode {
  id: string;
  tier: number;
  name: string;
  parentId: string | null;
  isArchived: boolean;
}

/**
 * Server Component — takes the full flat node list (from
 * getProjectLocationTree) and groups it by tier for display. Deliberately
 * a flat-list-grouped-by-tier layout rather than a nested/indented tree
 * view: simpler to render correctly without a live browser to visually
 * verify a recursive tree component against, and each row's "under X"
 * text already conveys the parent relationship without needing visual
 * nesting.
 */
export function LocationTreeManager({
  projectId,
  nodes,
  tierLabels,
}: {
  projectId: string;
  nodes: RawLocationNode[];
  tierLabels: { tier1: string; tier2: string; tier3: string; tier4: string };
}) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const byTier: Record<number, RawLocationNode[]> = { 1: [], 2: [], 3: [], 4: [] };
  for (const node of nodes) {
    byTier[node.tier]?.push(node);
  }

  function toRowData(node: RawLocationNode): LocationNodeRowData {
    const parent = node.parentId ? byId.get(node.parentId) : undefined;
    return {
      id: node.id,
      tier: node.tier,
      name: node.name,
      isArchived: node.isArchived,
      parentName: parent?.name,
    };
  }

  function activeParentOptions(tier: number) {
    return byTier[tier - 1]?.filter((n) => !n.isArchived).map((n) => ({ id: n.id, name: n.name })) ?? [];
  }

  const tierLabelByLevel = [tierLabels.tier1, tierLabels.tier2, tierLabels.tier3, tierLabels.tier4];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <h3 className="font-medium">Clone a layout onto other locations</h3>
        </CardHeader>
        <CardBody>
          <CloneLocationForm projectId={projectId} nodes={nodes} tierLabels={tierLabels} />
        </CardBody>
      </Card>

      {[1, 2, 3, 4].map((tier) => {
		  const tierLabel = tierLabelByLevel[tier - 1];

		  if (!tierLabel) return null;

		  const tierNodes = byTier[tier] ?? [];
		  const moveOptions = tier > 1 ? activeParentOptions(tier) : undefined;

        return (
          <Card key={tier}>
            <CardBody className="space-y-3">
              <h3 className="font-medium">
                Tier {tier}: {tierLabel} ({tierNodes.length})
              </h3>
              {tierNodes.length > 0 && (
                <div className="divide-y divide-charcoal-900/5 dark:divide-white/5">
                  {tierNodes.map((node) => (
                    <LocationNodeRow key={node.id} node={toRowData(node)} moveOptions={moveOptions} />
                  ))}
                </div>
              )}
              <div className="border-t border-charcoal-900/10 pt-3 dark:border-white/10">
                <AddLocationNodeForm
                  projectId={projectId}
                  tier={tier}
                  tierLabel={tierLabel}
                  parentOptions={tier > 1 ? activeParentOptions(tier) : undefined}
                />
              </div>
            </CardBody>
          </Card>
        );
      })}
    </div>
  );
}
