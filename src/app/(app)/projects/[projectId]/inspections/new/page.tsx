import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireProjectAccess } from "@/lib/session";
import { InspectionForm } from "@/components/inspections/inspection-form";

export default async function NewInspectionPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const { role } = await requireProjectAccess(projectId);

  const project = await prisma.project.findUnique({ where: { id: projectId }, select: { name: true } });
  if (!project) notFound();

  if (role !== "QC" && role !== "ADMIN") {
    return (
      <div className="max-w-lg space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-wide">New inspection</h1>
        <p className="text-sm text-charcoal-600 dark:text-concrete-200/70">
          Only QC can create inspections on this project.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-lg space-y-6">
      <h1 className="font-display text-3xl font-bold tracking-wide">New inspection — {project.name}</h1>
      <InspectionForm projectId={projectId} />
    </div>
  );
}
