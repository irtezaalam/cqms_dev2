import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth/auth";
import {
  getUserProjects,
  getManagementDashboardStats,
  getIssueTrends,
  getPicWorkloadRanking,
  getQcActivityRanking,
  getUnstaffedProjects,
} from "@/lib/queries";
import { prisma } from "@/lib/prisma";
import { StatCard } from "@/components/dashboard/stat-card";
import { SeverityDistribution } from "@/components/dashboard/severity-distribution";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { UnstaffedProjectsWarning } from "@/components/dashboard/unstaffed-projects-warning";
import { Card, CardHeader, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

/**
 * Management Dashboard (AGENTS.md): total issues, open/closed/overdue,
 * severity distribution, project performance ranking, issue trends.
 * Visible to PROJECT_MANAGER (monitoring only — no mutation actions are
 * rendered anywhere on this page) and ADMIN.
 *
 * Rewritten after walking through this as the actual executive using it:
 * every number on the previous version was a dead end (no links anywhere),
 * there was no trend line (an explicit AGENTS.md requirement, flagged as a
 * gap for two rounds), no way to tell a people problem from a project
 * problem, no staffing-gap signal, and no export. All fixed below — see
 * the README's "Walked through as the executive" section for the full
 * writeup.
 */
export default async function ManagementDashboardPage() {
  const session = await auth();
  if (!session?.user) return null;
  if (session.user.role !== "PROJECT_MANAGER" && session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const projects = await getUserProjects(session.user.id, session.user.role);
  const projectIds = projects.map((p) => p.id);

  const [stats, trends, picRanking, qcRanking, unstaffedProjects, closedByProject] = await Promise.all([
    getManagementDashboardStats(projectIds),
    getIssueTrends(projectIds),
    getPicWorkloadRanking(projectIds),
    getQcActivityRanking(projectIds),
    getUnstaffedProjects(projectIds),
    // Fixed N+1: the previous version ran one prisma.issue.count() per
    // project inside a .map(async ...) loop — a separate round-trip for
    // every single project on the list. A single groupBy gets every
    // project's closed count in one query.
    prisma.issue.groupBy({ by: ["projectId"], where: { projectId: { in: projectIds }, status: "CLOSED" }, _count: { _all: true } }),
  ]);

  const projectNames = new Map(projects.map((p) => [p.id, p.name]));
  const closedCountByProject = new Map(closedByProject.map((row) => [row.projectId, row._count._all]));

  const ranking = stats.byProject
    .map((row) => ({
      projectId: row.projectId,
      name: projectNames.get(row.projectId) ?? "Unknown project",
      total: row._count._all,
      closed: closedCountByProject.get(row.projectId) ?? 0,
    }))
    .sort((a, b) => b.total - a.total);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wide">Management dashboard</h1>
          <p className="text-sm text-charcoal-600 dark:text-concrete-200/70">
            Monitoring view across {projects.length} project{projects.length === 1 ? "" : "s"}.
          </p>
        </div>
        <a href="/api/export/issues">
          <Button size="sm" variant="outline">
            Export CSV
          </Button>
        </a>
      </div>

      <UnstaffedProjectsWarning projects={unstaffedProjects} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <StatCard label="Total issues" value={stats.total} href="/issues" />
        <StatCard label="Open" value={stats.open} tone="orange" href="/issues?status=OPEN" />
        <StatCard label="Closed" value={stats.closed} tone="green" href="/issues?status=CLOSED" />
        <StatCard label="Overdue" value={stats.overdue} tone="red" href="/issues?overdue=true" />
        <StatCard label="Needs triage" value={stats.needsTriage} tone="orange" href="/issues?needsTriage=true" />
      </div>

      <TrendChart data={trends} />

      <SeverityDistribution
        counts={stats.severityCounts as { CRITICAL: number; MAJOR: number; MINOR: number }}
        linkBasePath="/issues"
      />

      <Card>
        <CardHeader>
          <h3 className="font-medium">Project performance ranking</h3>
        </CardHeader>
        <CardBody className="space-y-2">
          {ranking.length === 0 && (
            <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">No issues recorded yet.</p>
          )}
          {ranking.map((row) => {
            const closeRate = row.total === 0 ? 0 : Math.round((row.closed / row.total) * 100);
            return (
              <Link
                key={row.projectId}
                href={`/projects/${row.projectId}`}
                className="flex items-center justify-between border-b border-charcoal-900/5 py-2 last:border-0 hover:bg-charcoal-900/[0.02] dark:border-white/5 dark:hover:bg-white/[0.02]"
              >
                <span className="text-sm font-medium">{row.name}</span>
                <span className="text-sm text-charcoal-600 dark:text-concrete-200/70">
                  {row.closed}/{row.total} closed ({closeRate}%)
                </span>
              </Link>
            );
          })}
        </CardBody>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <h3 className="font-medium">PIC workload</h3>
          </CardHeader>
          <CardBody className="space-y-2">
            {picRanking.length === 0 && (
              <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">No issues assigned yet.</p>
            )}
            {picRanking.slice(0, 8).map((pic) => (
              <div key={pic.picId} className="flex items-center justify-between border-b border-charcoal-900/5 py-2 last:border-0 dark:border-white/5">
                <span className="text-sm">{pic.name}</span>
                <span className="text-sm text-charcoal-600 dark:text-concrete-200/70">
                  {pic.openCount} open
                  {pic.overdueCount > 0 && <span className="text-site-red"> · {pic.overdueCount} overdue</span>}
                </span>
              </div>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="font-medium">QC activity</h3>
          </CardHeader>
          <CardBody className="space-y-2">
            {qcRanking.length === 0 && (
              <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">No inspections recorded yet.</p>
            )}
            {qcRanking.slice(0, 8).map((qc) => (
              <div key={qc.qcId} className="flex items-center justify-between border-b border-charcoal-900/5 py-2 last:border-0 dark:border-white/5">
                <span className="text-sm">{qc.name}</span>
                <span className="text-sm text-charcoal-600 dark:text-concrete-200/70">
                  {qc.inspectionCount} inspection{qc.inspectionCount === 1 ? "" : "s"}
                </span>
              </div>
            ))}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
