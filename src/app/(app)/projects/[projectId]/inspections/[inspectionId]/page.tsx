import Link from "next/link";
import { notFound } from "next/navigation";
import { getInspectionDetail, getProjectPics } from "@/lib/queries";
import { requireProjectAccess } from "@/lib/session";
import { nodeToLocationChain } from "@/lib/location-tree";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { IdPlate } from "@/components/ui/id-plate";
import { PhotoGallery } from "@/components/photo-gallery/photo-gallery";
import { LogFindingForm } from "@/components/findings/log-finding-form";
import { EditFindingControl } from "@/components/findings/edit-finding-control";
import { LocationBreadcrumb } from "@/components/locations/location-breadcrumb";
import { CompleteInspectionButton } from "@/components/inspections/complete-inspection-button";
import { ReopenInspectionButton } from "@/components/inspections/reopen-inspection-button";
import { formatDate } from "@/lib/utils";

export default async function InspectionDetailPage({
  params,
}: {
  params: Promise<{ projectId: string; inspectionId: string }>;
}) {
  const { projectId, inspectionId } = await params;
  const { role } = await requireProjectAccess(projectId);
  const canManage = role === "QC" || role === "ADMIN";

  const inspection = await getInspectionDetail(inspectionId);
  // Membership in `projectId` doesn't prove this inspection belongs to it —
  // someone who's a member of Project A could otherwise view Project B's
  // inspection by pairing A's projectId with B's inspectionId in the URL.
  if (!inspection || inspection.projectId !== projectId) notFound();

  const picOptions = canManage ? await getProjectPics(projectId) : [];
  // "Edit" on a finding is bounded to while the inspection is still open —
  // matches the boundary editFinding() itself enforces server-side, see
  // src/actions/findings.ts.
  const canEditFindings = canManage && !inspection.completedAt;

  // The sticky location default: findings are already ordered newest-first
  // (see getInspectionDetail), so findings[0] — if it exists — IS the most
  // recently logged finding. No location data lives on the Inspection
  // itself; the QC's first logged finding establishes it, and it carries
  // forward from there.
  const mostRecentFinding = inspection.findings[0];
  const initialLocationChain = mostRecentFinding
    ? nodeToLocationChain(mostRecentFinding.locationNode)
    : undefined;

  const tierLabels = {
    tier1: inspection.project.locationTier1Label,
    tier2: inspection.project.locationTier2Label,
    tier3: inspection.project.locationTier3Label,
    tier4: inspection.project.locationTier4Label,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <IdPlate>{inspection.number}</IdPlate>
            <Badge tone={inspection.workType === "FINISHING" ? "blue" : "neutral"}>
              {inspection.workType === "FINISHING" ? "Finishing" : "Structural"}
            </Badge>
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-wide">{inspection.title}</h1>
          <p className="text-sm text-charcoal-600 dark:text-concrete-200/70">{formatDate(inspection.createdAt)}</p>
        </div>
        {inspection.completedAt ? (
          <div className="flex items-center gap-2">
            <Badge tone="green">Completed {formatDate(inspection.completedAt)}</Badge>
            {canManage && <ReopenInspectionButton inspectionId={inspection.id} />}
          </div>
        ) : (
          canManage && <CompleteInspectionButton inspectionId={inspection.id} />
        )}
      </div>

      {canManage && !inspection.completedAt && (
        <LogFindingForm
          inspectionId={inspection.id}
          projectId={projectId}
          workType={inspection.workType}
          tierLabels={tierLabels}
          initialLocationChain={initialLocationChain}
          picOptions={picOptions}
        />
      )}

      {/*
        Collapsed by default — the form above is the thing a QC mid-visit
        actually needs in front of them; the running list is one tap away
        rather than pushing the form down the page as it grows. <details>
        is native HTML, so this needs no client component or extra JS.
      */}
      <details className="group">
        <summary className="cursor-pointer text-sm font-medium text-charcoal-700 dark:text-concrete-200/80">
          Findings logged so far ({inspection.findings.length})
        </summary>
        <div className="mt-3 space-y-3">
          {inspection.findings.map((finding) => {
            const needsTriage =
              finding.issue && (!finding.issue.severity || !finding.issue.assignedPicId || !finding.issue.dueDate);
            return (
              <Card key={finding.id}>
                <CardBody className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge tone={finding.type === "ISSUE" ? "orange" : "neutral"}>{finding.type}</Badge>
                    <div className="flex items-center gap-2">
                      {needsTriage && <Badge tone="orange">Needs triage</Badge>}
                      {finding.issue ? (
                        <Link href={`/issues/${finding.issue.id}`}>
                          <IdPlate>{finding.issue.number}</IdPlate>
                        </Link>
                      ) : finding.type === "ISSUE" ? (
                        // Shouldn't occur for anything logged via the
                        // current flow (logFinding() creates both
                        // together) — only possible for legacy data from
                        // before this redesign.
                        <span className="text-xs text-charcoal-500 dark:text-concrete-200/60">No issue linked</span>
                      ) : null}
                    </div>
                  </div>
                  <p className="text-sm">{finding.description}</p>
                  <p className="text-xs text-charcoal-500 dark:text-concrete-200/60">
                    <LocationBreadcrumb node={finding.locationNode} detail={finding.locationDetail} />
                    {finding.category ? ` · ${finding.category}` : ""}
                  </p>
                  {finding.attachments.length > 0 && (
                    <PhotoGallery urls={finding.attachments.map((a) => a.url)} />
                  )}
                  {canEditFindings && (
                    <EditFindingControl
                      findingId={finding.id}
                      initialDescription={finding.description}
                      initialCategory={finding.category}
                    />
                  )}
                </CardBody>
              </Card>
            );
          })}
          {inspection.findings.length === 0 && (
            <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">No findings recorded yet.</p>
          )}
        </div>
      </details>
    </div>
  );
}
