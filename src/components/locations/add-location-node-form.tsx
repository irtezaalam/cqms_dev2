"use client";

import { useState, useTransition } from "react";
import { createLocationNode } from "@/actions/locations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

/**
 * parentOptions is only relevant for tier 2-4 (omit/empty for tier 1,
 * which has no parent). The manager component passes down only ACTIVE
 * parent-tier nodes — creating a new child under an archived parent would
 * immediately be unreachable through the QC's picker anyway, since
 * getLocationChildren() only returns active parents in the first place.
 */
export function AddLocationNodeForm({
  projectId,
  tier,
  tierLabel,
  parentOptions,
}: {
  projectId: string;
  tier: number;
  tierLabel: string;
  parentOptions?: { id: string; name: string }[];
}) {
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState(parentOptions?.[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const needsParent = tier > 1;
  const canSubmit = name.trim().length > 0 && (!needsParent || !!parentId);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    startTransition(async () => {
      try {
        await createLocationNode({ projectId, tier, name, parentId: needsParent ? parentId : undefined });
        setName("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not create location.");
      }
    });
  }

  if (needsParent && (!parentOptions || parentOptions.length === 0)) {
    return (
      <p className="text-xs text-charcoal-500 dark:text-concrete-200/60">
        Add at least one Tier {tier - 1} location before adding a {tierLabel}.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2">
      {needsParent && (
        <div>
          <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
            Under
          </label>
          <Select value={parentId} onChange={(e) => setParentId(e.target.value)}>
            {parentOptions!.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
      )}
      <div className="flex-1">
        <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
          New {tierLabel} name
        </label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={`e.g. ${tierLabel} 1`} />
      </div>
      <Button type="submit" size="sm" disabled={isPending || !canSubmit}>
        {isPending ? "Adding…" : "Add"}
      </Button>
      {error && <p className="w-full text-sm text-site-red">{error}</p>}
    </form>
  );
}
