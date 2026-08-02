"use client";

import { useState, useTransition } from "react";
import { submitCorrectiveAction } from "@/actions/corrective-actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CameraCapture } from "@/components/camera/camera-capture";

/** PIC-only form (gated by the parent server component checking role before rendering this). */
export function CorrectiveActionForm({ issueId, projectId }: { issueId: string; projectId: string }) {
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        await submitCorrectiveAction({ issueId, description, evidenceUrls: photos });
        setDescription("");
        setPhotos([]);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not submit corrective action.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-md border border-charcoal-900/10 p-3 dark:border-white/10">
      <p className="text-sm font-medium">Submit corrective action</p>
      <Textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="What was done to address this issue?"
        rows={3}
      />
      <CameraCapture projectId={projectId} category="corrective-actions" value={photos} onChange={setPhotos} />
      {error && <p className="text-sm text-site-red">{error}</p>}
      <Button type="submit" disabled={isPending || !description.trim() || photos.length === 0}>
        {isPending ? "Submitting…" : "Submit for verification"}
      </Button>
      {photos.length === 0 && (
        <p className="text-xs text-charcoal-500 dark:text-concrete-200/60">
          At least one photo of evidence is required.
        </p>
      )}
    </form>
  );
}
