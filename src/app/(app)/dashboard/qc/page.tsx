import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth/auth";
import { getUserProjects, getQcDashboardStats, listIssuesForProjects, listIssuesNeedingTriage, listIncompleteInspections } from "@/lib/queries";
import { StatCard } from "@/components/dashboard/stat-card";
import { IssueViewToggle } from "@/components/issues/issue-view-toggle";
import { NewInspectionButton } from "@/components/inspections/new-inspection-button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { IdPlate } from "@/components/ui/id-plate";
import { formatDate } from "@/lib/utils";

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
  const incompleteInspections = await listIncompleteInspections(projectIds);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wide">QC dashboard</h1>
          <p className="text-sm text-charcoal-600 dark:text-concrete-200/70">Your verification queue and inspection activity.</p>
        </div>
        <NewInspectionButton projects={projects} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Inspections completed" value={stats.inspectionsCompleted} />
        <StatCard label="Pending verifications" value={stats.pendingVerification} tone="orange" />
        <StatCard label="Issues raised" value={stats.issuesRaised} />
        <StatCard label="Needs triage" value={stats.needsTriage} tone="orange" />
      </div>

      {incompleteInspections.length > 0 && (
        <div>
          <h2 className="mb-3 font-display text-xl font-bold tracking-wide">Incomplete inspections</h2>
          <p className="mb-3 text-sm text-charcoal-600 dark:text-concrete-200/70">
            Inspections started in the field that have not been completed yet.
          </p>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {incompleteInspections.map((inspection) => (
              <Link key={inspection.id} href={`/projects/${inspection.projectId}/inspections/${inspection.id}`}>
                <Card className="p-4 transition-shadow hover:shadow-sm">
                  <div className="flex items-start justify-between">
                    <IdPlate>{inspection.number}</IdPlate>
                    <Badge tone="amber">In progress</Badge>
                  </div>
                  <p className="mt-2 font-medium">{inspection.title}</p>
                  <p className="mt-1 text-sm text-charcoal-600 dark:text-concrete-200/70">
                    {inspection._count.findings} findings · {inspection._count.issues} issues
                  </p>
                  <p className="mt-1 text-xs text-charcoal-500 dark:text-concrete-200/60">
                    {formatDate(inspection.createdAt)}
                  </p>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      )}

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
