"use client";

import { useState, useTransition } from "react";
import { completeInspection } from "@/actions/inspections";
import { Button } from "@/components/ui/button";

/**
 * Wires up completeInspection(), which previously existed as a working,
 * permission-checked server action with no UI anywhere calling it.
 */
export function CompleteInspectionButton({ inspectionId }: { inspectionId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    setError(null);
    startTransition(async () => {
      try {
        await completeInspection(inspectionId);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not complete inspection.");
      }
    });
  }

  return (
    <div>
      <Button size="sm" className="bg-green-600 text-white hover:bg-green-700" variant="outline" onClick={handleClick} disabled={isPending}>
        {isPending ? "Marking complete…" : "Mark inspection complete"}
      </Button>
      {error && <p className="mt-1 text-sm text-site-red">{error}</p>}
    </div>
  );
}
