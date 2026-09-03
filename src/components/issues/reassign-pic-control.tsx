"use client";

import { useState, useTransition } from "react";
import { reassignPic } from "@/actions/issues";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";

export interface PicOption {
  id: string;
  name: string;
  trade?: string | null;
}

/**
 * Wires up reassignPic(), which previously existed as a working,
 * permission-checked server action with no UI anywhere calling it.
 */
export function ReassignPicControl({
  issueId,
  currentPicId,
  picOptions,
}: {
  issueId: string;
  currentPicId: string;
  picOptions: PicOption[];
}) {
  const [newPicId, setNewPicId] = useState(currentPicId);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPicId === currentPicId) return;
    setError(null);
    startTransition(async () => {
      try {
        await reassignPic({ issueId, newPicId });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not reassign PIC.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-end gap-2">
      <div className="flex-1">
        <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
          Reassign to
        </label>
        <Select value={newPicId} onChange={(e) => setNewPicId(e.target.value)}>
          {picOptions.map((pic) => (
            <option key={pic.id} value={pic.id}>
              {pic.trade ? `${pic.name} — ${pic.trade}` : pic.name}
            </option>
          ))}
        </Select>
      </div>
      <Button type="submit" size="sm" variant="outline" disabled={isPending || newPicId === currentPicId}>
        {isPending ? "Reassigning…" : "Reassign"}
      </Button>
      {error && <p className="text-sm text-site-red">{error}</p>}
    </form>
  );
}
