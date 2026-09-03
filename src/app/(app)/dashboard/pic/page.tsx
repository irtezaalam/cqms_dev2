import { redirect } from "next/navigation";
import { auth } from "@/auth/auth";
import {
  listIssuesNeedingAction,
  listIssuesWaitingOnQc,
  getPicDashboardStats,
} from "@/lib/queries";
import { StatCard } from "@/components/dashboard/stat-card";
import { IssueViewToggle } from "@/components/issues/issue-view-toggle";
import { SeverityFilter } from "@/components/issues/severity-filter";
import type { IssueSeverity } from "@prisma/client";

const VALID_SEVERITIES: IssueSeverity[] = ["CRITICAL", "MAJOR", "MINOR"];

/**
 * PIC Dashboard (AGENTS.md): assigned issues, due today, overdue issues.
 *
 * Fix 8: previously one flat list of every non-CLOSED issue, mixing
 * "I need to act on this" with "I already submitted, waiting on QC" — a PIC
 * with 10 issues, 7 of them PENDING_VERIFICATION, saw the same 10 items every
 * day with no way to tell which needed them. Now split into two sections.
 *
 * Fix 7: severity filter applied to the "needs action" list — the section
 * that actually matters for triaging a day's work.
 */
export default async function PicDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ severity?: string }>;
}) {
  const session = await auth();
  if (!session?.user) return null;
  if (session.user.role !== "PIC" && session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const { severity } = await searchParams;
  const severityFilter = VALID_SEVERITIES.find((s) => s === severity);

  const stats = await getPicDashboardStats(session.user.id);
  const [needsAction, waitingOnQc] = await Promise.all([
    listIssuesNeedingAction(session.user.id),
    listIssuesWaitingOnQc(session.user.id),
  ]);

  const filteredNeedsAction = severityFilter
    ? needsAction.filter((i) => i.severity === severityFilter)
    : needsAction;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-wide">My issues</h1>
        <p className="text-sm text-charcoal-600 dark:text-concrete-200/70">Corrective actions assigned to you.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Assigned" value={stats.assigned} />
        <StatCard label="Due today" value={stats.dueToday} tone="orange" />
        <StatCard label="Overdue" value={stats.overdue} tone="red" />
        <StatCard label="Waiting on QC" value={stats.waitingOnQc} />
      </div>

      <div>
        <h2 className="mb-2 font-display text-xl font-bold tracking-wide">Needs your action</h2>
        <div className="mb-3">
          <SeverityFilter current={severityFilter} basePath="/dashboard/pic" />
        </div>
        <IssueViewToggle issues={filteredNeedsAction} />
      </div>

      {waitingOnQc.length > 0 && (
        <div>
          <h2 className="mb-2 font-display text-xl font-bold tracking-wide">Waiting on QC</h2>
          <p className="mb-3 text-sm text-charcoal-600 dark:text-concrete-200/70">
            You&apos;ve submitted a corrective action or exception request — no action needed from you right now.
          </p>
          <IssueViewToggle issues={waitingOnQc} />
        </div>
      )}
    </div>
  );
}
