"use client";

import { useState, useTransition } from "react";
import { archiveProject, unarchiveProject } from "@/actions/projects";
import { Button } from "@/components/ui/button";

/**
 * "A completed project has no way to be retired from the active list."
 * Reversible by design (unarchiveProject) — a simple confirm() is enough
 * friction for something undoable, rather than a full modal.
 */
export function ArchiveProjectControl({ projectId, isArchived }: { projectId: string; isArchived: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    if (!isArchived && !window.confirm("Archive this project? It will be hidden from the default project list, but nothing is deleted — you can unarchive it any time.")) {
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        if (isArchived) {
          await unarchiveProject(projectId);
        } else {
          await archiveProject(projectId);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not update this project.");
      }
    });
  }

  return (
    <div>
      <Button size="sm" variant={isArchived ? "outline" : "ghost"} onClick={handleClick} disabled={isPending}>
        {isPending ? "Saving…" : isArchived ? "Unarchive" : "Archive project"}
      </Button>
      {error && <p className="mt-1 text-sm text-site-red">{error}</p>}
    </div>
  );
}
