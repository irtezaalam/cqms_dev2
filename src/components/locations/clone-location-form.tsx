"use client";

import { useMemo, useState, useTransition } from "react";
import { cloneLocationSubtree } from "@/actions/locations";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { RawLocationNode } from "@/components/locations/location-tree-manager";

/**
 * "Multiple floors with the same exact layout but some in the middle
 * could have a difference in layout... admin needs to input manually all
 * the same data for each floor which could be tedious." This is the fix:
 * build one floor's Zone/Room structure once, then apply it to as many
 * other floors as share that layout in a single action — onto floors that
 * already exist (pick from a list) and/or floors that don't exist yet
 * (type new names, created on the fly). Floors with a different layout
 * are simply left out of both lists and built/edited normally.
 *
 * Every candidate list here is pre-filtered client-side to match what
 * cloneLocationSubtree() would actually accept (same tier as source,
 * currently empty) — not because the server doesn't also validate this
 * (it does, independently), but so the admin never hits a rejection for
 * something the UI could have prevented by simply not offering it.
 */
export function CloneLocationForm({
  projectId,
  nodes,
  tierLabels,
}: {
  projectId: string;
  nodes: RawLocationNode[];
  tierLabels: { tier1: string; tier2: string; tier3: string; tier4: string };
}) {
  const tierLabelByLevel = [tierLabels.tier1, tierLabels.tier2, tierLabels.tier3, tierLabels.tier4];

  const childCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of nodes) {
      if (n.parentId && !n.isArchived) counts.set(n.parentId, (counts.get(n.parentId) ?? 0) + 1);
    }
    return counts;
  }, [nodes]);

  // Only tiers 1-3 have anything below them to clone, and only nodes that
  // currently have at least one active child are useful as a template.
  const sourceCandidates = useMemo(
    () => nodes.filter((n) => !n.isArchived && n.tier <= 3 && (childCounts.get(n.id) ?? 0) > 0),
    [nodes, childCounts]
  );

  const [sourceId, setSourceId] = useState(sourceCandidates[0]?.id ?? "");
  const [selectedTargetIds, setSelectedTargetIds] = useState<Set<string>>(new Set());
  const [newNamesText, setNewNamesText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const source = nodes.find((n) => n.id === sourceId);
  const tierLabel = source ? tierLabelByLevel[source.tier - 1] : undefined;

  // Existing candidates: same tier as source, not the source itself,
  // active, and currently empty — exactly what the server would accept.
  const existingTargetCandidates = useMemo(() => {
    if (!source) return [];
    return nodes.filter(
      (n) => n.id !== source.id && n.tier === source.tier && !n.isArchived && (childCounts.get(n.id) ?? 0) === 0
    );
  }, [nodes, source, childCounts]);

  function toggleTarget(id: string) {
    setSelectedTargetIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const newNames = newNamesText
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  const canSubmit = !!source && (selectedTargetIds.size > 0 || newNames.length > 0);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || !source) return;
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      try {
        const result = await cloneLocationSubtree({
          projectId,
          sourceNodeId: source.id,
          existingTargetIds: Array.from(selectedTargetIds),
          newTargetNames: newNames,
        });
        setSuccess(`Cloned "${source.name}" onto ${result.targetCount} location(s) — ${result.nodesCreated} new entries created.`);
        setSelectedTargetIds(new Set());
        setNewNamesText("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not clone this structure.");
      }
    });
  }

  if (sourceCandidates.length === 0) {
    return (
      <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">
        Build out at least one {tierLabels.tier2.toLowerCase()} (or higher tier) with children before you can clone
        its layout onto others.
      </p>
    );
  }
  
    return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
          Copy the layout from
        </label>
        <Select
          value={sourceId}
          onChange={(e) => {
            setSourceId(e.target.value);
            setSelectedTargetIds(new Set());
          }}
        >
          {sourceCandidates.map((n) => (
            <option key={n.id} value={n.id}>
              {tierLabelByLevel[n.tier - 1]}: {n.name}
            </option>
          ))}
        </Select>
      </div>

      {source && tierLabel && (
        <>
          <div>
            <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
              Apply to existing {tierLabel.toLowerCase()}s (empty ones only)
            </label>
            {existingTargetCandidates.length === 0 ? (
              <p className="text-xs text-charcoal-500 dark:text-concrete-200/60">
                No other empty {tierLabel.toLowerCase()}s to apply this to yet — you can
                still create new ones below.
              </p>
            ) : (
              <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border border-charcoal-900/10 p-2 dark:border-white/10">
                {existingTargetCandidates.map((n) => (
                  <label key={n.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={selectedTargetIds.has(n.id)}
                      onChange={() => toggleTarget(n.id)}
                    />
                    {n.name}
                  </label>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
              Or create new {tierLabel.toLowerCase()}s with this layout (one name per line)
            </label>
            <Textarea
              value={newNamesText}
              onChange={(e) => setNewNamesText(e.target.value)}
              placeholder={`Floor 4\nFloor 5\nFloor 7`}
              rows={3}
            />
            <p className="mt-1 text-xs text-charcoal-500 dark:text-concrete-200/60">
              Skip any that have a different layout — build or edit those separately afterward.
            </p>
          </div>

          {error && <p className="text-sm text-site-red">{error}</p>}
          {success && !error && <p className="text-sm text-site-green">{success}</p>}

          <Button type="submit" size="sm" disabled={isPending || !canSubmit}>
            {isPending ? "Cloning…" : "Clone layout"}
          </Button>
        </>
      )}
    </form>
  );
}