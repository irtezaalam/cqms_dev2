"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createInspection } from "@/actions/inspections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

/**
 * "QC creates inspection first." Rendered only for QC/Admin by the parent
 * page. Work type replaces the old building/floor/zone fields — an
 * inspection no longer carries a location of its own (see the Inspection
 * model's comment in schema.prisma); instead it declares whether it's a
 * Finishing or Structural walk, which governs the minimum location-tier
 * depth required on every Issue logged during it (Tier 1+2 for
 * Structural, all 4 for Finishing — see minimumRequiredTier() in
 * src/lib/location-tree.ts).
 *
 * Title is genuinely optional here, matching createInspectionSchema —
 * naming an inspection before you've even started walking the site is
 * backwards; createInspection() generates a real default
 * ("Finishing inspection — Jul 13, 2026") when left blank.
 */
export function InspectionForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [workType, setWorkType] = useState<"FINISHING" | "STRUCTURAL">("FINISHING");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const inspection = await createInspection({
          projectId,
          title: title.trim() || undefined,
          workType,
        });
        router.push(`/projects/${projectId}/inspections/${inspection.id}`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not create inspection.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label className="mb-1 block text-sm font-medium">
          Work type <span className="text-site-red">*</span>
        </label>
        <Select value={workType} onChange={(e) => setWorkType(e.target.value as typeof workType)}>
          <option value="FINISHING">Finishing works</option>
          <option value="STRUCTURAL">Structural works</option>
        </Select>
        <p className="mt-1 text-xs text-charcoal-500 dark:text-concrete-200/60">
          {workType === "FINISHING"
            ? "Issues logged during this inspection will require all four location tiers."
            : "Issues logged during this inspection will require only the first two location tiers."}
        </p>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Title (optional)</label>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Level 12 MEP rough-in" />
      </div>
      {error && <p className="text-sm text-site-red">{error}</p>}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Creating…" : "Create inspection"}
      </Button>
    </form>
  );
}
