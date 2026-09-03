"use client";

import { useState, useTransition } from "react";
import { updateProjectLocationLabels } from "@/actions/locations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * "Configure the names of the hierarchy levels (e.g., Building → Tower,
 * Floor → Level, etc.) to suit the project's structure." Separate from
 * renaming an individual location VALUE (e.g. "Block A" -> "Tower A") —
 * this renames the TIER itself, which applies project-wide to every node
 * at that tier.
 */
export function LocationTierLabelsForm({
  projectId,
  initialLabels,
}: {
  projectId: string;
  initialLabels: { tier1: string; tier2: string; tier3: string; tier4: string };
}) {
  const [tier1, setTier1] = useState(initialLabels.tier1);
  const [tier2, setTier2] = useState(initialLabels.tier2);
  const [tier3, setTier3] = useState(initialLabels.tier3);
  const [tier4, setTier4] = useState(initialLabels.tier4);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      try {
        await updateProjectLocationLabels({
          projectId,
          locationTier1Label: tier1,
          locationTier2Label: tier2,
          locationTier3Label: tier3,
          locationTier4Label: tier4,
        });
        setSuccess(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save tier names.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
            Tier 1 name
          </label>
          <Input value={tier1} onChange={(e) => setTier1(e.target.value)} placeholder="Block" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
            Tier 2 name
          </label>
          <Input value={tier2} onChange={(e) => setTier2(e.target.value)} placeholder="Floor" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
            Tier 3 name
          </label>
          <Input value={tier3} onChange={(e) => setTier3(e.target.value)} placeholder="Zone" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
            Tier 4 name
          </label>
          <Input value={tier4} onChange={(e) => setTier4(e.target.value)} placeholder="Room" />
        </div>
      </div>
      {error && <p className="text-sm text-site-red">{error}</p>}
      {success && !error && <p className="text-sm text-site-green">Saved.</p>}
      <Button
        type="submit"
        size="sm"
        variant="outline"
        disabled={isPending || !tier1.trim() || !tier2.trim() || !tier3.trim() || !tier4.trim()}
      >
        {isPending ? "Saving…" : "Save tier names"}
      </Button>
    </form>
  );
}
