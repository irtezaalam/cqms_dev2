import Link from "next/link";
import { auth } from "@/auth/auth";
import { prisma } from "@/lib/prisma";
import { getUserProjects } from "@/lib/queries";
import { Card, CardBody } from "@/components/ui/card";
import { IdPlate } from "@/components/ui/id-plate";

/**
 * Target of the camera tab in the mobile bottom nav. "Camera capture is
 * the default for evidence" — but a photo needs an inspection to attach
 * to, so this page is a fast picker into the most relevant open
 * inspection rather than a bare camera with nowhere for the photo to go.
 */
export default async function CapturePage() {
  const session = await auth();
  if (!session?.user) return null;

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
            <CardBody>
              <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">
                No open inspections. Start one from a project page first.
              </p>
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}
