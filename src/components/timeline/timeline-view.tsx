import {
  PlusCircle,
  RefreshCw,
  UserCog,
  MessageSquare,
  Wrench,
  CheckCircle2,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
} from "lucide-react";
import { formatDateTime } from "@/lib/utils";

export interface TimelineEntry {
  id: string;
  type: string;
  createdAt: Date | string;
  actor: { name: string };
  metadata: Record<string, unknown> | null;
}

const ICON: Record<string, typeof PlusCircle> = {
  ISSUE_CREATED: PlusCircle,
  STATUS_CHANGED: RefreshCw,
  ASSIGNMENT_CHANGED: UserCog,
  COMMENT_ADDED: MessageSquare,
  CORRECTIVE_ACTION_SUBMITTED: Wrench,
  VERIFICATION_COMPLETED: CheckCircle2,
  EXCEPTION_REQUESTED: ShieldAlert,
  EXCEPTION_APPROVED: ShieldCheck,
  EXCEPTION_REJECTED: ShieldX,
  ISSUE_CLOSED: Lock,
  ISSUE_REOPENED: RotateCcw,
};

const LABEL: Record<string, string> = {
  ISSUE_CREATED: "Issue created",
  STATUS_CHANGED: "Status changed",
  ASSIGNMENT_CHANGED: "Reassigned",
  COMMENT_ADDED: "Comment added",
  CORRECTIVE_ACTION_SUBMITTED: "Corrective action submitted",
  VERIFICATION_COMPLETED: "Verification completed",
  EXCEPTION_REQUESTED: "Exception requested",
  EXCEPTION_APPROVED: "Exception approved",
  EXCEPTION_REJECTED: "Exception rejected",
  ISSUE_CLOSED: "Issue closed",
  ISSUE_REOPENED: "Issue reopened",
};

/**
 * Read-only history log — AGENTS.md: "Timeline entries: Cannot be edited.
 * Cannot be deleted." There is intentionally no edit/delete affordance
 * anywhere in this component or the actions that feed it.
 */
export function TimelineView({ events }: { events: TimelineEntry[] }) {
  if (events.length === 0) {
    return <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">No activity yet.</p>;
  }

  return (
    <ol className="relative space-y-5 border-l border-charcoal-900/10 pl-5 dark:border-white/10">
      {events.map((event) => {
        const Icon = ICON[event.type] ?? RefreshCw;
        return (
          <li key={event.id} className="relative">
            <span className="absolute -left-[27px] flex h-5 w-5 items-center justify-center rounded-full bg-white ring-2 ring-charcoal-900/10 dark:bg-charcoal-900 dark:ring-white/10">
              <Icon className="h-3 w-3 text-charcoal-600 dark:text-concrete-200/70" />
            </span>
            <p className="text-sm font-medium">{LABEL[event.type] ?? event.type}</p>
            <p className="text-xs text-charcoal-500 dark:text-concrete-200/60">
              {event.actor.name} · {formatDateTime(event.createdAt)}
            </p>
            {event.metadata && Object.keys(event.metadata).length > 0 && (
              <p className="mt-1 text-xs text-charcoal-600 dark:text-concrete-200/70">
                {Object.entries(event.metadata)
                  .filter(([, v]) => v !== null && v !== undefined && v !== "")
                  .map(([k, v]) => `${k}: ${String(v)}`)
                  .join(" · ")}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
