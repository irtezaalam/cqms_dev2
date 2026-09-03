"use client";

import { useState, useTransition } from "react";
import { Pencil, X, Archive, ArchiveRestore } from "lucide-react";
import { renameLocationNode, archiveLocationNode, unarchiveLocationNode, moveLocationNode } from "@/actions/locations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface LocationNodeRowData {
  id: string;
  tier: number;
  name: string;
  isArchived: boolean;
  parentName?: string;
}

/**
 * One row per location node. moveOptions is only passed for tier 2-4
 * (Tier 1 nodes can't be moved — assertValidMove() in
 * src/lib/location-tree.ts rejects it outright, there's no parent tier
 * above Tier 1 to reassign onto).
 */
export function LocationNodeRow({
  node,
  moveOptions,
}: {
  node: LocationNodeRowData;
  moveOptions?: { id: string; name: string }[];
}) {
  const [editing, setEditing] = useState(false);
  const [moving, setMoving] = useState(false);
  const [name, setName] = useState(node.name);
  const [newParentId, setNewParentId] = useState(moveOptions?.[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRename(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        await renameLocationNode({ nodeId: node.id, name });
        setEditing(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not rename.");
      }
    });
  }

  function handleMove(e: React.FormEvent) {
    e.preventDefault();
    if (!newParentId) return;
    setError(null);
    startTransition(async () => {
      try {
        await moveLocationNode({ nodeId: node.id, newParentId });
        setMoving(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not move.");
      }
    });
  }

  function handleArchiveToggle() {
    setError(null);
    startTransition(async () => {
      try {
        if (node.isArchived) {
          await unarchiveLocationNode({ nodeId: node.id });
        } else {
          await archiveLocationNode({ nodeId: node.id });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not update.");
      }
    });
  }

  if (editing) {
    return (
      <form onSubmit={handleRename} className="flex items-center gap-2 py-1.5">
        <Input value={name} onChange={(e) => setName(e.target.value)} className="h-8" />
        <Button type="submit" size="sm" disabled={isPending || !name.trim()}>
          Save
        </Button>
        <button type="button" onClick={() => setEditing(false)} className="text-charcoal-500 dark:text-concrete-200/60">
          <X className="h-4 w-4" />
        </button>
      </form>
    );
  }

  if (moving) {
    return (
      <form onSubmit={handleMove} className="flex items-center gap-2 py-1.5">
        <Select value={newParentId} onChange={(e) => setNewParentId(e.target.value)} className="h-8">
          {(moveOptions ?? []).map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.name}
            </option>
          ))}
        </Select>
        <Button type="submit" size="sm" disabled={isPending || !newParentId}>
          Move
        </Button>
        <button type="button" onClick={() => setMoving(false)} className="text-charcoal-500 dark:text-concrete-200/60">
          <X className="h-4 w-4" />
        </button>
      </form>
    );
  }

  return (
    <div className={cn("flex items-center justify-between gap-2 py-1.5", node.isArchived && "opacity-50")}>
      <div>
        <span className="text-sm">{node.name}</span>
        {node.parentName && (
          <span className="ml-2 text-xs text-charcoal-500 dark:text-concrete-200/60">under {node.parentName}</span>
        )}
        {node.isArchived && (
          <Badge tone="neutral" className="ml-2">
            Archived
          </Badge>
        )}
        {error && <p className="text-xs text-site-red">{error}</p>}
      </div>
      {!node.isArchived && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label={`Rename ${node.name}`}
            className="text-charcoal-500 hover:text-charcoal-700 dark:text-concrete-200/60 dark:hover:text-concrete-200"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          {moveOptions && moveOptions.length > 0 && (
            <button
              type="button"
              onClick={() => setMoving(true)}
              className="text-xs text-charcoal-500 underline dark:text-concrete-200/60"
            >
              Move
            </button>
          )}
          <button
            type="button"
            onClick={handleArchiveToggle}
            disabled={isPending}
            aria-label={`Archive ${node.name}`}
            className="text-charcoal-500 hover:text-site-red dark:text-concrete-200/60"
          >
            <Archive className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      {node.isArchived && (
        <button
          type="button"
          onClick={handleArchiveToggle}
          disabled={isPending}
          aria-label={`Unarchive ${node.name}`}
          className="flex items-center gap-1 text-xs text-charcoal-600 hover:text-charcoal-800 dark:text-concrete-200/70"
        >
          <ArchiveRestore className="h-3.5 w-3.5" /> Restore
        </button>
      )}
    </div>
  );
}
