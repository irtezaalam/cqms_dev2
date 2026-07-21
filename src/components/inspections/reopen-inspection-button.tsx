"use client";

import { useState, useTransition } from "react";
import { reopenInspection } from "@/actions/inspections";
import { Button } from "@/components/ui/button";

export function ReopenInspectionButton({ inspectionId }: { inspectionId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    setError(null);
    startTransition(async () => {
      try {
        await reopenInspection(inspectionId);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not reopen inspection.");
      }
    });
  }

  return (
    <div>
      <Button size="sm" variant="ghost" onClick={handleClick} disabled={isPending}>
        {isPending ? "Reopening…" : "Reopen"}
      </Button>
      {error && <p className="mt-1 text-sm text-site-red">{error}</p>}
    </div>
  );
}
