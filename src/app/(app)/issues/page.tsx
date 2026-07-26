import Link from "next/link";
import { auth } from "@/auth/auth";
import { getUserProjects } from "@/lib/queries";
import { prisma } from "@/lib/prisma";
import { redirectIfPageOutOfRange } from "@/lib/pagination";
import { IssueViewToggle } from "@/components/issues/issue-view-toggle";
import { IssueStatusFilter } from "@/components/issues/issue-status-filter";
import { SeverityFilter } from "@/components/issues/severity-filter";
import { Pagination } from "@/components/ui/pagination";
import { Badge } from "@/components/ui/badge";
import { Header } from "@/components/layout/header";
import type { IssueStatus, IssueSeverity, Prisma } from "@prisma/client";

const VALID_STATUSES: IssueStatus[] = [
  "OPEN",
  "IN_PROGRESS",
  "PENDING_VERIFICATION",
  "EXCEPTION_REQUESTED",
  "EXCEPTION_APPROVED",
  "EXCEPTION_REJECTED",
  "CLOSED",
  "REOPENED",
];

const VALID_SEVERITIES: IssueSeverity[] = ["CRITICAL", "MAJOR", "MINOR"];

const PAGE_SIZE = 25;

/**
 * "overdue" and "needsTriage" are boolean toggles, not enum selects like
 * status/severity — reached primarily via the Management Dashboard's stat
 * card links (StatCard href props) rather than a visible filter pill.
 * Still surfaced with a small badge + "Clear filter" link once active, so
 * landing here from a dashboard link doesn't leave an undiscoverable
 * silent filter applied.
 */
export default async function IssuesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; severity?: string; overdue?: string; needsTriage?: string; page?: string }>;
}) {
  const session = await auth();
  if (!session?.user) return null;

  const { status, severity, overdue, needsTriage, page: pageParam } = await searchParams;
  const statusFilter = VALID_STATUSES.find((s) => s === status);
  const severityFilter = VALID_SEVERITIES.find((s) => s === severity);
  const overdueFilter = overdue === "true";
  const needsTriageFilter = needsTriage === "true";
  const page = Math.max(1, Number.parseInt(pageParam ?? "1", 10) || 1);

  const projects = await getUserProjects(session.user.id, session.user.role);
  const projectIds = projects.map((p) => p.id);

  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);

  // Built as independent fields rather than object-spreading each filter's
  // conditions in — spreading would let a later filter's `status` key
  // silently overwrite an earlier one's (e.g. someone manually combining
  // ?status=OPEN&overdue=true in the URL would otherwise lose the explicit
  // OPEN filter to overdue's own `status: { not: "CLOSED" }`).
  const where: Prisma.IssueWhereInput = { projectId: { in: projectIds } };
  if (statusFilter) {
    where.status = statusFilter;
  } else if (overdueFilter || needsTriageFilter) {
    where.status = { not: "CLOSED" };
  }
  if (severityFilter) where.severity = severityFilter;
  if (overdueFilter) where.dueDate = { lt: todayStart };
  if (needsTriageFilter) where.OR = [{ severity: null }, { assignedPicId: null }, { dueDate: null }];

  const [issues, totalCount] = await Promise.all([
    prisma.issue.findMany({
      where,
      include: {
				  assignedPic: {
					select: {
					  name: true,
					},
				  },
				  locationNode: {
					select: {
					  id: true,
					  name: true,
					  tier: true,
					},
				  },
				},
      // nulls last so untriaged issues (no due date yet) don't sort above
      // ones with real, actionable due dates.
      orderBy: { dueDate: { sort: "asc", nulls: "last" } },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.issue.count({ where }),
  ]);
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const extraParams = {
    status: statusFilter,
    severity: severityFilter,
    overdue: overdueFilter ? "true" : undefined,
    needsTriage: needsTriageFilter ? "true" : undefined,
  };
  redirectIfPageOutOfRange(page, totalPages, "/issues", extraParams);

  return (
    <div className="space-y-6">
      <Header title="Issues" />
      <h1 className="hidden font-display text-3xl font-bold tracking-wide md:block">Issues</h1>

      {(overdueFilter || needsTriageFilter) && (
        <div className="flex items-center gap-2">
          <Badge tone="orange">{overdueFilter ? "Overdue only" : "Needs triage only"}</Badge>
          <Link href="/issues" className="text-xs text-charcoal-500 underline dark:text-concrete-200/60">
            Clear filter
          </Link>
        </div>
      )}

      <div className="space-y-2">
        <IssueStatusFilter current={statusFilter} basePath="/issues" extraParams={{ severity: severityFilter }} />
        <SeverityFilter current={severityFilter} basePath="/issues" extraParams={{ status: statusFilter }} />
      </div>
      <IssueViewToggle issues={issues} />
      <Pagination page={page} totalPages={totalPages} basePath="/issues" extraParams={extraParams} />
    </div>
  );
}
