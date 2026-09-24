import type { IssueCardData } from "@/components/issues/issue-card";
import { IssueStatusBadge } from "@/components/issues/issue-status-badge";
import { SeverityBadge } from "@/components/issues/severity-badge";
import { LocationBreadcrumb } from "@/components/locations/location-breadcrumb";
import { IdPlate } from "@/components/ui/id-plate";
import { cn, formatDate, isOverdue } from "@/lib/utils";
import Link from "next/link";

/** Dense table view for issues — desktop / tablet default per "Table + Card view toggle". */
export function IssueTable({ issues }: { issues: IssueCardData[] }) {
  return (
    <div className="overflow-x-auto rounded-md border border-charcoal-900/10 dark:border-white/10">
      <table className="w-full text-sm">
        <thead className="bg-charcoal-900/[0.03] text-left text-xs uppercase tracking-wide text-charcoal-600 dark:bg-white/5 dark:text-concrete-200/70">
          <tr>
            <th className="px-4 py-3">Issue</th>
            <th className="px-4 py-3">Category</th>
            <th className="px-4 py-3">Severity</th>
            <th className="px-4 py-3">Location</th>
            <th className="px-4 py-3">PIC</th>
            <th className="px-4 py-3">Due</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-charcoal-900/10 dark:divide-white/10">
          {issues.map((issue) => {
            const overdue =
              issue.status !== "CLOSED" &&
              !!issue.dueDate &&
              isOverdue(issue.dueDate);
            return (
              <tr
                key={issue.id}
                className="hover:bg-charcoal-900/[0.02] dark:hover:bg-white/[0.03]"
              >
                <td className="px-4 py-3">
                  <Link href={`/issues/${issue.id}`}>
                    <IdPlate>{issue.number}</IdPlate>
                  </Link>
                </td>
                <td className="px-4 py-3">{issue.category}</td>
                <td className="px-4 py-3">
                  <SeverityBadge severity={issue.severity} />
                </td>
                <td className="px-4 py-3 text-charcoal-600 dark:text-concrete-200/70">
                  {issue.locationNode ? (
                    <LocationBreadcrumb
                      node={issue.locationNode}
                      detail={issue.locationDetail}
                    />
                  ) : (
                    <span className="text-site-amber">
                      Pending location verification
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {issue.assignedPic?.name ?? "Unassigned"}
                </td>
                <td className={cn(overdue && "font-semibold text-site-red")}>
                  <span className="px-4 py-3 block">
                    {issue.dueDate ? formatDate(issue.dueDate) : "—"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <IssueStatusBadge status={issue.status} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
