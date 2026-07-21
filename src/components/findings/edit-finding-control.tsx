"use client";

import { useState, useTransition } from "react";
import { Pencil, X } from "lucide-react";
import { editFinding } from "@/actions/findings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/**
 * "I make a typo in a severity — picked Minor, meant Major... There's no
 * way to fix it." That specific case (severity on an Issue) is now fixed
 * via TriageForm, which is re-callable. This is the equivalent for a
 * Finding's own free-text fields — description and category — which
 * triage doesn't touch since it's Issue-specific.
 */
export function EditFindingControl({
  findingId,
  initialDescription,
  initialCategory,
}: {
  findingId: string;
  initialDescription: string;
  initialCategory: string | null;
}) {
  const [editing, setEditing] = useState(false);
  const [description, setDescription] = useState(initialDescription);
  const [category, setCategory] = useState(initialCategory ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="inline-flex items-center gap-1 text-xs font-medium text-charcoal-500 hover:text-charcoal-700 dark:text-concrete-200/60 dark:hover:text-concrete-200"
      >
        <Pencil className="h-3 w-3" /> Edit
      </button>
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        await editFinding({ findingId, description, category: category || undefined });
        setEditing(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save changes.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2 rounded-md bg-charcoal-900/[0.03] p-2 dark:bg-white/5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-charcoal-600 dark:text-concrete-200/70">Editing</p>
        <button
          type="button"
          onClick={() => setEditing(false)}
          aria-label="Cancel editing"
          className="text-charcoal-500 hover:text-charcoal-700 dark:text-concrete-200/60"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" />
      <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
      {error && <p className="text-xs text-site-red">{error}</p>}
      <Button type="submit" size="sm" disabled={isPending || description.trim().length < 3}>
        {isPending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
