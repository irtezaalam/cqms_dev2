import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getProjectLocationTree } from "@/lib/queries";
import { requireProjectAccess } from "@/lib/session";
import { LocationTierLabelsForm } from "@/components/locations/location-tier-labels-form";
import { LocationTreeManager } from "@/components/locations/location-tree-manager";
import { IdPlate } from "@/components/ui/id-plate";

/**
 * "Users with permission to create or manage projects should be able to
 * modify the location hierarchy at any time... Changes should only affect
 * the selected project and should be immediately reflected in the QC
 * issue logging form." Admin-only (same check as every other project-
 * management action), scoped to the one project via the URL param — every
 * mutation here (createLocationNode etc.) independently re-validates
 * project scoping too, this page-level gate is a UX convenience on top of
 * that, not the actual security boundary.
 */
export default async function ProjectLocationsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const { role } = await requireProjectAccess(projectId);
  if (role !== "ADMIN") redirect(`/projects/${projectId}`);

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      name: true,
      code: true,
      locationTier1Label: true,
      locationTier2Label: true,
      locationTier3Label: true,
      locationTier4Label: true,
    },
  });
  if (!project) notFound();

  const nodes = await getProjectLocationTree(projectId);

  return (
    <div className="space-y-6">
      <div>
        <IdPlate>{project.code}</IdPlate>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-wide">Location hierarchy</h1>
        <p className="text-sm text-charcoal-600 dark:text-concrete-200/70">
          Changes here apply only to {project.name} and take effect immediately in the QC issue-logging form.
        </p>
      </div>

      <div className="rounded-md border border-charcoal-900/10 p-4 dark:border-white/10">
        <h2 className="mb-3 font-medium">Tier names</h2>
        <LocationTierLabelsForm
          projectId={projectId}
          initialLabels={{
            tier1: project.locationTier1Label,
            tier2: project.locationTier2Label,
            tier3: project.locationTier3Label,
            tier4: project.locationTier4Label,
          }}
        />
      </div>

      <LocationTreeManager
        projectId={projectId}
        nodes={nodes}
        tierLabels={{
          tier1: project.locationTier1Label,
          tier2: project.locationTier2Label,
          tier3: project.locationTier3Label,
          tier4: project.locationTier4Label,
        }}
      />
    </div>
  );
}
