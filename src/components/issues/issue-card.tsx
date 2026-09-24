import { IssueStatusBadge } from "@/components/issues/issue-status-badge";
import { SeverityBadge } from "@/components/issues/severity-badge";
import { LocationBreadcrumb } from "@/components/locations/location-breadcrumb";
import { IdPlate } from "@/components/ui/id-plate";
import { cn, formatDate, isOverdue } from "@/lib/utils";
import Link from "next/link";

export interface IssueLocationNode {
  id: string;
  tier: number;
  name: string;
  parent?: IssueLocationNode | null;
}

export interface PendingLocationProposal {
  tier1Name: string | null;
  tier2Name: string | null;
  tier3Name: string | null;
  tier4Name: string | null;
  status: string;
}

export interface IssueCardData {
  id: string;
  number: string;
  category: string;
  /** null until triaged — see triageIssue(). */
  severity: "CRITICAL" | "MAJOR" | "MINOR" | null;
  status:
    | "OPEN"
    | "IN_PROGRESS"
    | "PENDING_VERIFICATION"
    | "EXCEPTION_REQUESTED"
    | "EXCEPTION_APPROVED"
    | "EXCEPTION_REJECTED"
    | "CLOSED"
    | "REOPENED";
  locationNode: IssueLocationNode | null;
  locationProposal?: PendingLocationProposal | null;
  locationDetail?: string | null;
  /** null until triaged. */
  dueDate: Date | string | null;
  /** null until triaged. */
  assignedPic: { name: string } | null;
}

const SEVERITY_EDGE = {
  CRITICAL: "before:bg-site-red",
  MAJOR: "before:bg-site-amber",
  MINOR: "before:bg-site-blue",
} as const;

/** Card list view for issues. Severity is a colored edge stripe, like a physical tag — orange for "needs triage" still reads as "pay attention to this". */
export function IssueCard({ issue }: { issue: IssueCardData }) {
  const overdue =
    issue.status !== "CLOSED" && !!issue.dueDate && isOverdue(issue.dueDate);

  return (
    <Link
      href={`/issues/${issue.id}`}
      className={cn(
        "relative block overflow-hidden rounded-md border border-charcoal-900/10 bg-white p-4 pl-5 transition-shadow hover:shadow-sm dark:bg-charcoal-900 dark:border-white/10",
        "before:absolute before:inset-y-0 before:left-0 before:w-1.5",
        issue.severity
          ? SEVERITY_EDGE[issue.severity]
          : "before:bg-site-orange",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <IdPlate>{issue.number}</IdPlate>
        <IssueStatusBadge status={issue.status} />
      </div>
      <p className="mt-2 font-medium text-charcoal-900 dark:text-concrete-100">
        {issue.category}
      </p>
      <p className="mt-0.5 text-sm text-charcoal-600 dark:text-concrete-200/70">
        {issue.locationNode ? (
          <LocationBreadcrumb
            node={issue.locationNode}
            detail={issue.locationDetail}
          />
        ) : (
          <PendingLocationText
            proposal={issue.locationProposal}
            detail={issue.locationDetail}
          />
        )}
      </p>
      <div className="mt-3 flex items-center justify-between text-sm">
        <SeverityBadge severity={issue.severity} />
        {issue.dueDate ? (
          <span
            className={cn(
              "text-charcoal-600 dark:text-concrete-200/70",
              overdue && "font-semibold text-site-red",
            )}
          >
            Due {formatDate(issue.dueDate)}
            {overdue && " · Overdue"}
          </span>
        ) : (
          <span className="text-charcoal-500 dark:text-concrete-200/50">
            No due date yet
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-charcoal-500 dark:text-concrete-200/50">
        PIC: {issue.assignedPic?.name ?? "Unassigned"}
      </p>
    </Link>
  );
}

function PendingLocationText({
  proposal,
  detail,
}: {
  proposal?: PendingLocationProposal | null;
  detail?: string | null;
}) {
  const label = [
    proposal?.tier1Name,
    proposal?.tier2Name,
    proposal?.tier3Name,
    proposal?.tier4Name,
  ]
    .filter(Boolean)
    .join(" / ");
  return (
    <span>
      {label || "Location pending"}
      {detail ? ` — ${detail}` : ""}
      <span className="ml-2 font-medium text-site-amber">
        Pending verification
      </span>
    </span>
  );
}
