import Link from "next/link";
import { auth } from "@/auth/auth";
import { prisma } from "@/lib/prisma";
import { getUserProjects, listIssuesNeedingAction } from "@/lib/queries";
import { Card, CardBody } from "@/components/ui/card";
import { IdPlate } from "@/components/ui/id-plate";
import { Button } from "@/components/ui/button";
import { SeverityBadge } from "@/components/issues/severity-badge";
import { LocationBreadcrumb } from "@/components/locations/location-breadcrumb";

/**
 * Target of the camera tab in the mobile bottom nav.
 *
 * Fix: this used to show the same "pick an open inspection" list to
 * every role — but that only makes sense for QC/Admin (who log
 * Findings). A PIC doesn't have finding:create, so tapping through to an
 * inspection showed them a page with no log-finding form and nothing
 * else for them to do — the single most prominent button on their phone
 * led nowhere useful. This is now role-aware: QC/Admin still pick an
 * inspection to log a finding into; PIC instead picks one of their own
 * open issues, landing on the issue detail page where their actual
 * evidence-capture flow (CorrectiveActionForm's camera) already lives.
 * PROJECT_MANAGER can't act on anything here at all (matches the nav
 * itself no longer showing them this button, but this still handles a
 * direct URL visit gracefully).
 */
export default async function CapturePage() {
  const session = await auth();
  if (!session?.user) return null;

  if (session.user.role === "PROJECT_MANAGER") {
    return (
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-wide">Capture evidence</h1>
        <p className="text-sm text-charcoal-600 dark:text-concrete-200/70">
          Project Managers monitor projects but don&apos;t log findings or submit corrective actions, so there&apos;s
          nothing to capture here.
        </p>
      </div>
    );
  }

  if (session.user.role === "PIC") {
    const issues = await listIssuesNeedingAction(session.user.id);
    return (
      <div className="space-y-4">
        <h1 className="font-display text-3xl font-bold tracking-wide">Capture evidence</h1>
        <p className="text-sm text-charcoal-600 dark:text-concrete-200/70">
          Pick the issue this photo is evidence for.
        </p>
        <div className="space-y-2">
          {issues.map((issue) => (
            <Link key={issue.id} href={`/issues/${issue.id}`}>
              <Card className="p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <IdPlate>{issue.number}</IdPlate>
                    <p className="mt-1 text-sm font-medium">{issue.category}</p>
                    <p className="mt-0.5 text-xs text-charcoal-500 dark:text-concrete-200/60">
                      <LocationBreadcrumb node={issue.locationNode} />
                    </p>
                  </div>
                  <SeverityBadge severity={issue.severity} />
                </div>
              </Card>
            </Link>
          ))}
          {issues.length === 0 && (
            <Card>
              <CardBody>
                <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">
                  No issues currently need your action.
                </p>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    );
  }

  // QC / Admin — unchanged from before, plus a link out of the empty state.
  const projects = await getUserProjects(session.user.id, session.user.role);
  const openInspections = await prisma.inspection.findMany({
    where: { projectId: { in: projects.map((p) => p.id) }, completedAt: null },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { project: { select: { name: true } } },
  });

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl font-bold tracking-wide">Capture evidence</h1>
      <p className="text-sm text-charcoal-600 dark:text-concrete-200/70">
        Pick the inspection this photo belongs to.
      </p>

      <div className="space-y-2">
        {openInspections.map((inspection) => (
          <Link key={inspection.id} href={`/projects/${inspection.projectId}/inspections/${inspection.id}`}>
            <Card className="p-3">
              <div className="flex items-center justify-between">
                <div>
                  <IdPlate>{inspection.number}</IdPlate>
                  <p className="mt-1 text-sm font-medium">{inspection.title}</p>
                </div>
                <p className="text-xs text-charcoal-500 dark:text-concrete-200/60">{inspection.project.name}</p>
              </div>
            </Card>
          </Link>
        ))}
        {openInspections.length === 0 && (
          <Card>
            <CardBody className="space-y-2">
              <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">
                No open inspections yet.
              </p>
              <Link href="/projects">
                <Button size="sm" variant="outline">
                  Go to Projects
                </Button>
              </Link>
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}
