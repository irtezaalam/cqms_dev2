import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getUsersNotOnProject } from "@/lib/queries";
import { requireProjectAccess } from "@/lib/session";
import { Card, CardHeader, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { IdPlate } from "@/components/ui/id-plate";
import { AddMemberForm } from "@/components/projects/add-member-form";
import { ProjectMemberRow } from "@/components/projects/project-member-row";
import { ArchiveProjectControl } from "@/components/projects/archive-project-control";
import { formatDate } from "@/lib/utils";

export default async function ProjectDetailPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  // Membership check FIRST — this used to be a raw findUnique with no
  // access control at all, meaning any logged-in user could view any
  // project's members/inspections by guessing/knowing its ID.
  const { user, role: projectRole } = await requireProjectAccess(projectId);

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      members: { include: { user: { select: { id: true, name: true, email: true } } } },
      inspections: { orderBy: { createdAt: "desc" }, take: 10 },
      _count: { select: { issues: true } },
    },
  });
  if (!project) notFound();

  const openIssues = await prisma.issue.count({ where: { projectId, status: { not: "CLOSED" } } });

  // Fix: creating a project used to route straight to /locations with
  // zero mention of staffing, and nothing on the project page itself
  // called out a staffing gap — this banner (visible to everyone who can
  // see the page, same as the dashboard-wide version) makes it immediately
  // obvious right after a brand-new, unstaffed project is created.
  const hasQc = project.members.some((m) => m.role === "QC");
  const hasPic = project.members.some((m) => m.role === "PIC");
  const missingRoles = [!hasQc && "QC", !hasPic && "PIC"].filter(Boolean) as string[];

  // Fix: AddMemberForm used to require typing a user's exact email from
  // memory with no way to browse who exists — this powers the new picker.
  const usersNotOnProject = user.role === "ADMIN" ? await getUsersNotOnProject(projectId) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <IdPlate>{project.code}</IdPlate>
            {project.isArchived && <Badge>Archived</Badge>}
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-wide">{project.name}</h1>
          {project.description && (
            <p className="mt-1 text-sm text-charcoal-600 dark:text-concrete-200/70">{project.description}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {(projectRole === "QC" || projectRole === "ADMIN") && !project.isArchived && (
            <Link href={`/projects/${project.id}/inspections/new`}>
              <Button size="sm">New inspection</Button>
            </Link>
          )}
          {user.role === "ADMIN" && (
            <>
              <Link href={`/projects/${project.id}/locations`}>
                <Button size="sm" variant="outline">
                  Manage locations
                </Button>
              </Link>
              <ArchiveProjectControl projectId={project.id} isArchived={project.isArchived} />
            </>
          )}
        </div>
      </div>

      {!project.isArchived && missingRoles.length > 0 && (
        <div className="flex items-start gap-2 rounded-md border border-site-amber/40 bg-site-amber/10 p-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-site-amber" />
          <p className="text-sm">
            This project has no {missingRoles.join(" and no ")} assigned — it won&apos;t get{" "}
            {[!hasQc && "inspected", !hasPic && "corrective actions worked"].filter(Boolean).join(" or have ")}{" "}
            until someone is added below.
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs uppercase text-charcoal-500 dark:text-concrete-200/60">Inspections</p>
          <p className="font-display text-2xl font-bold">{project.inspections.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-charcoal-500 dark:text-concrete-200/60">Open issues</p>
          <p className="font-display text-2xl font-bold text-site-orange-dark dark:text-site-orange">{openIssues}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-charcoal-500 dark:text-concrete-200/60">Total issues</p>
          <p className="font-display text-2xl font-bold">{project._count.issues}</p>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <h3 className="font-medium">Recent inspections</h3>
          <Link href={`/projects/${project.id}/inspections`} className="text-sm text-site-orange-dark dark:text-site-orange">
            View all
          </Link>
        </CardHeader>
        <CardBody className="space-y-2">
          {project.inspections.length === 0 && (
            <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">No inspections yet.</p>
          )}
          {project.inspections.map((inspection) => (
            <Link
              key={inspection.id}
              href={`/projects/${project.id}/inspections/${inspection.id}`}
              className="flex items-center justify-between border-b border-charcoal-900/5 py-2 last:border-0 dark:border-white/5"
            >
              <div>
                <IdPlate>{inspection.number}</IdPlate>
                <p className="mt-1 text-sm">{inspection.title}</p>
              </div>
              <div className="text-right text-xs text-charcoal-500 dark:text-concrete-200/60">
                <p>{formatDate(inspection.createdAt)}</p>
                <Badge tone={inspection.completedAt ? "green" : "amber"}>
                  {inspection.completedAt ? "Completed" : "In progress"}
                </Badge>
              </div>
            </Link>
          ))}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h3 className="font-medium">Project members</h3>
        </CardHeader>
        <CardBody className="space-y-3">
          <div className="divide-y divide-charcoal-900/5 dark:divide-white/5">
            {project.members.map((m) =>
              user.role === "ADMIN" ? (
                <ProjectMemberRow
                  key={m.id}
                  projectId={project.id}
                  member={{ userId: m.user.id, name: m.user.name, email: m.user.email, role: m.role, trade: m.trade }}
                />
              ) : (
                <div key={m.id} className="flex items-center justify-between py-1">
                  <div>
                    <p className="text-sm font-medium">{m.user.name}</p>
                    <p className="text-xs text-charcoal-500 dark:text-concrete-200/60">{m.user.email}</p>
                  </div>
                  <Badge>{m.role.replace("_", " ")}</Badge>
                </div>
              )
            )}
            {project.members.length === 0 && (
              <p className="py-1 text-sm text-charcoal-500 dark:text-concrete-200/60">No members yet.</p>
            )}
          </div>
          {user.role === "ADMIN" && (
            <div className="border-t border-charcoal-900/10 pt-3 dark:border-white/10">
              <AddMemberForm projectId={project.id} existingUsers={usersNotOnProject} />
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
