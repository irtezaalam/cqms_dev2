import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireProjectAccess } from "@/lib/session";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { IdPlate } from "@/components/ui/id-plate";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

export default async function ProjectInspectionsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const { role } = await requireProjectAccess(projectId);

  const project = await prisma.project.findUnique({ where: { id: projectId }, select: { name: true, code: true } });
  if (!project) notFound();

  const inspections = await prisma.inspection.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { findings: true, issues: true } } },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold tracking-wide">{project.name} — Inspections</h1>
        {(role === "QC" || role === "ADMIN") && (
          <Link href={`/projects/${projectId}/inspections/new`}>
            <Button size="sm">New inspection</Button>
          </Link>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {inspections.map((inspection) => (
          <Link key={inspection.id} href={`/projects/${projectId}/inspections/${inspection.id}`}>
            <Card className="p-4 transition-shadow hover:shadow-sm">
              <div className="flex items-start justify-between">
                <IdPlate>{inspection.number}</IdPlate>
                <Badge tone={inspection.completedAt ? "green" : "amber"}>
                  {inspection.completedAt ? "Completed" : "In progress"}
                </Badge>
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
        {inspections.length === 0 && (
          <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">No inspections yet.</p>
        )}
      </div>
    </div>
  );
}
