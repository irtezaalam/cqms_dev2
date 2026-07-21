import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth/auth";
import { getUserProjects, getQcDashboardStats, listIssuesForProjects, listIssuesNeedingTriage } from "@/lib/queries";
import { StatCard } from "@/components/dashboard/stat-card";
import { IssueViewToggle } from "@/components/issues/issue-view-toggle";
import { Button } from "@/components/ui/button";

/** QC Dashboard (AGENTS.md): inspections completed, pending verifications, issues raised. */
export default async function QcDashboardPage() {
  const session = await auth();
  if (!session?.user) return null;
  if (session.user.role !== "QC" && session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const projects = await getUserProjects(session.user.id, session.user.role);
  const projectIds = projects.map((p) => p.id);
  const stats = await getQcDashboardStats(projectIds);
  const pendingIssues = await listIssuesForProjects(projectIds, { status: ["PENDING_VERIFICATION"] });
  const triageIssues = await listIssuesNeedingTriage(projectIds);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wide">QC dashboard</h1>
          <p className="text-sm text-charcoal-600 dark:text-concrete-200/70">Your verification queue and inspection activity.</p>
        </div>
        {projects[0] && (
          <Link href={`/projects/${projects[0].id}/inspections/new`}>
            <Button size="sm">New inspection</Button>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Inspections completed" value={stats.inspectionsCompleted} />
        <StatCard label="Pending verifications" value={stats.pendingVerification} tone="orange" />
        <StatCard label="Issues raised" value={stats.issuesRaised} />
        <StatCard label="Needs triage" value={stats.needsTriage} tone="orange" />
      </div>

      {triageIssues.length > 0 && (
        <div>
          <h2 className="mb-3 font-display text-xl font-bold tracking-wide">Needs triage</h2>
          <p className="mb-3 text-sm text-charcoal-600 dark:text-concrete-200/70">
            Logged in the field without a severity, PIC, or due date yet — open one to fill these in.
          </p>
          <IssueViewToggle issues={triageIssues} />
        </div>
      )}

      <div>
        <h2 className="mb-3 font-display text-xl font-bold tracking-wide">Awaiting your verification</h2>
        <IssueViewToggle issues={pendingIssues} />
      </div>
    </div>
  );
}
