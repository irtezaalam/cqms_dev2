import { Badge } from "@/components/ui/badge";
import { PhotoGallery } from "@/components/photo-gallery/photo-gallery";
import { formatDateTime } from "@/lib/utils";

export interface CorrectiveActionData {
  id: string;
  description: string;
  status: "SUBMITTED" | "VERIFIED" | "REJECTED";
  createdAt: Date | string;
  submittedBy: { name: string };
  attachments: { id: string; url: string }[];
  /**
   * Fix 4: the QC's rejection note was previously stored only in the
   * timeline and never shown on the corrective action itself — the PIC saw
   * "REJECTED" in red and had to hunt through the timeline to find the
   * actual feedback. Correlated server-side in the issue detail page and
   * passed directly here so the context is immediately visible.
   */
  rejectionNote?: string | null;
}

const TONE = {
  SUBMITTED: "amber",
  VERIFIED: "green",
  REJECTED: "red",
} as const;

/** "PIC can submit multiple corrective actions per issue. Each submission must include evidence." */
export function CorrectiveActionList({ actions }: { actions: CorrectiveActionData[] }) {
  if (actions.length === 0) {
    return (
      <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">
        No corrective actions submitted yet.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {actions.map((action) => (
        <li key={action.id} className="rounded-md border border-charcoal-900/10 p-3 dark:border-white/10">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-medium">{action.submittedBy.name}</p>
              <p className="text-xs text-charcoal-500 dark:text-concrete-200/60">
                {formatDateTime(action.createdAt)}
              </p>
            </div>
            <Badge tone={TONE[action.status]}>{action.status}</Badge>
          </div>
          <p className="mt-2 text-sm text-charcoal-700 dark:text-concrete-200/90">{action.description}</p>
          {action.status === "REJECTED" && action.rejectionNote && (
            <div className="mt-2 rounded-sm border border-site-red/20 bg-site-red/5 px-3 py-2">
              <p className="text-xs font-medium text-site-red">QC feedback</p>
              <p className="mt-0.5 text-sm text-charcoal-700 dark:text-concrete-200/90">
                {action.rejectionNote}
              </p>
            </div>
          )}
          <div className="mt-2">
            <PhotoGallery urls={action.attachments.map((a) => a.url)} />
          </div>
        </li>
      ))}
    </ul>
  );
}
