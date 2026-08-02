"use client";

import { useState, useTransition } from "react";
import { addComment } from "@/actions/comments";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PhotoGallery } from "@/components/photo-gallery/photo-gallery";
import { CameraCapture } from "@/components/camera/camera-capture";
import { formatDateTime } from "@/lib/utils";

export interface CommentData {
  id: string;
  body: string;
  createdAt: Date | string;
  author: { name: string };
  attachments: { id: string; url: string }[];
}

/**
 * "Every issue must include a discussion thread... QC comments, PIC
 * replies, file attachments allowed. All comments must appear in
 * timeline." The form previously hardcoded attachmentUrls to [] — the
 * action and schema already supported attachments, but nothing in the UI
 * let someone actually attach a photo. Reusing CameraCapture here too.
 */
export function CommentThread({ issueId, projectId, comments }: { issueId: string; projectId: string; comments: CommentData[] }) {
  const [body, setBody] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setError(null);
    startTransition(async () => {
      try {
        await addComment({ issueId, body, attachmentUrls: photos });
        setBody("");
        setPhotos([]);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not post comment.");
      }
    });
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-4">
        {comments.map((comment) => (
          <li key={comment.id} className="rounded-md border border-charcoal-900/10 p-3 dark:border-white/10">
            <div className="flex items-baseline justify-between">
              <p className="text-sm font-medium">{comment.author.name}</p>
              <p className="text-xs text-charcoal-500 dark:text-concrete-200/60">
                {formatDateTime(comment.createdAt)}
              </p>
            </div>
            <p className="mt-1 whitespace-pre-wrap text-sm text-charcoal-700 dark:text-concrete-200/90">
              {comment.body}
            </p>
            {comment.attachments.length > 0 && (
              <div className="mt-2">
                <PhotoGallery urls={comment.attachments.map((a) => a.url)} />
              </div>
            )}
          </li>
        ))}
        {comments.length === 0 && (
          <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">No comments yet.</p>
        )}
      </ul>

      <form onSubmit={handleSubmit} className="space-y-2">
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Add a comment…"
          rows={3}
        />
        <CameraCapture projectId={projectId} category="comments" value={photos} onChange={setPhotos} max={5} />
        {error && <p className="text-sm text-site-red">{error}</p>}
        <Button type="submit" disabled={isPending || !body.trim()} size="sm">
          {isPending ? "Posting…" : "Post comment"}
        </Button>
      </form>
    </div>
  );
}
