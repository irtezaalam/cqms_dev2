import { CommentThread } from "@/components/comments/comment-thread";
import { CorrectiveActionForm } from "@/components/corrective-actions/corrective-action-form";
import { CorrectiveActionList } from "@/components/corrective-actions/corrective-action-list";
import { IssueActions } from "@/components/issues/issue-actions";
import { IssueStatusBadge } from "@/components/issues/issue-status-badge";
import { ReassignPicControl } from "@/components/issues/reassign-pic-control";
import { SeverityBadge } from "@/components/issues/severity-badge";
import { TriageForm } from "@/components/issues/triage-form";
import { LocationBreadcrumb } from "@/components/locations/location-breadcrumb";
import { PhotoGallery } from "@/components/photo-gallery/photo-gallery";
import { TimelineView } from "@/components/timeline/timeline-view";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { IdPlate } from "@/components/ui/id-plate";
import { getIssueDetail, getProjectPics } from "@/lib/queries";
import { requireProjectAccess } from "@/lib/session";
import { cn, formatDate, isOverdue } from "@/lib/utils";
import { notFound } from "next/navigation";

export default async function IssueDetailPage({
  params,
}: {
  params: Promise<{ issueId: string }>;
}) {
  const { issueId } = await params;

  const issue = await getIssueDetail(issueId);
  if (!issue) notFound();

  const { user, role } = await requireProjectAccess(issue.projectId);
  const overdue =
    issue.status !== "CLOSED" && !!issue.dueDate && isOverdue(issue.dueDate);
  const needsTriage = !issue.severity || !issue.assignedPicId || !issue.dueDate;
  const canTriage =
    (role === "QC" || role === "ADMIN") && issue.status !== "CLOSED";
  const canSubmitCorrectiveAction =
    !needsTriage &&
    (role === "ADMIN" || (role === "PIC" && issue.assignedPicId === user.id)) &&
    ["OPEN", "IN_PROGRESS", "REOPENED", "EXCEPTION_REJECTED"].includes(
      issue.status,
    );
  const canReassign =
    (role === "QC" || role === "ADMIN") &&
    issue.status !== "CLOSED" &&
    !needsTriage;
  const picOptions = canTriage ? await getProjectPics(issue.projectId) : [];

  /**
   * Fix 4: correlate rejection notes from timeline events with their
   * corrective actions. The QC's note on a rejection is stored in
   * TimelineEvent.metadata.note, written alongside VERIFICATION_COMPLETED,
   * but CorrectiveActionList never had access to it — the PIC saw "REJECTED"
   * with no explanation and had to hunt the timeline. We correlate positionally:
   * for each CORRECTIVE_ACTION_SUBMITTED event (which carries the CA's id in
   * metadata.correctiveActionId), the next VERIFICATION_COMPLETED event is
   * the one that verified/rejected it.
   */
  const rejectionNoteById = new Map<string, string>();
  let pendingCaId: string | null = null;
  for (const event of issue.timelineEvents) {
    const meta = event.metadata as Record<string, unknown> | null;
    if (
      event.type === "CORRECTIVE_ACTION_SUBMITTED" &&
      meta?.correctiveActionId
    ) {
      pendingCaId = String(meta.correctiveActionId);
    } else if (event.type === "VERIFICATION_COMPLETED" && pendingCaId && meta) {
      const note = meta.note;
      if (note && typeof note === "string" && meta.decision !== "APPROVE") {
        rejectionNoteById.set(pendingCaId, note);
      }
      pendingCaId = null;
    }
  }

  const correctiveActionsWithNotes = issue.correctiveActions.map((ca) => ({
    ...ca,
    rejectionNote: rejectionNoteById.get(ca.id) ?? null,
  }));

  // Fix 9: the original finding photos — what the QC actually photographed
  // on site. Previously `finding: true` in getIssueDetail returned only
  // scalar fields, so attachments were not included. getIssueDetail now
  // uses `finding: { include: { attachments: true } }`.
  const findingPhotos = issue.finding?.attachments ?? [];

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between gap-2">
          <IdPlate>{issue.number}</IdPlate>
          <IssueStatusBadge status={issue.status} />
        </div>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-wide">
          {issue.category}
        </h1>
        <p className="text-sm text-charcoal-600 dark:text-concrete-200/70">
          {issue.locationNode ? (
            <LocationBreadcrumb
              node={issue.locationNode}
              detail={issue.locationDetail}
            />
          ) : (
            <span className="text-site-amber">
              {[
                issue.locationProposal?.tier1Name,
                issue.locationProposal?.tier2Name,
                issue.locationProposal?.tier3Name,
                issue.locationProposal?.tier4Name,
              ]
                .filter(Boolean)
                .join(" / ")}{" "}
              · Pending verification
            </span>
          )}{" "}
          · Inspection <IdPlate>{issue.inspection.number}</IdPlate>
        </p>
      </div>

      {/* Fix 9: show finding photos near the top so a PIC going to the location
          can see exactly what the QC photographed rather than trying to locate
          "the problem" from a text description alone. */}
        {issue.finding && (
          <Card>
            <CardBody>
              {issue.finding.description && (
                <div>
                  <p className="text-xs uppercase text-charcoal-500 dark:text-concrete-200/60">
                    Finding Description
                  </p>

                  <p className="mt-2 whitespace-pre-wrap text-sm text-charcoal-800 dark:text-concrete-100">
                    {issue.finding.description}
                  </p>
                </div>
              )}

              {findingPhotos.length > 0 && (
                <div className="mt-5">
                  <p className="mb-3 text-xs uppercase text-charcoal-500 dark:text-concrete-200/60">
                    Original Inspection Photos
                  </p>

                  <PhotoGallery urls={findingPhotos.map((a) => a.url)} />
                </div>
              )}
            </CardBody>
          </Card>
        )}

      {needsTriage && canTriage && (
        <TriageForm
          issueId={issue.id}
          currentSeverity={issue.severity}
          currentPicId={issue.assignedPicId}
          currentDueDate={issue.dueDate}
          picOptions={picOptions}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-4">
          <p className="text-xs uppercase text-charcoal-500 dark:text-concrete-200/60">
            Severity
          </p>
          <div className="mt-1">
            <SeverityBadge severity={issue.severity} />
          </div>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-charcoal-500 dark:text-concrete-200/60">
            Assigned PIC
          </p>
          <p className="mt-1 font-medium">
            {issue.assignedPic?.name ?? "Unassigned"}
          </p>
          {canReassign && issue.assignedPic && picOptions.length > 0 && (
            <div className="mt-2">
              <ReassignPicControl
                issueId={issue.id}
                currentPicId={issue.assignedPic.id}
                picOptions={picOptions}
              />
            </div>
          )}
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-charcoal-500 dark:text-concrete-200/60">
            Due date
          </p>
          {issue.dueDate ? (
            <p className={cn("mt-1 font-medium", overdue && "text-site-red")}>
              {formatDate(issue.dueDate)} {overdue && "· Overdue"}
            </p>
          ) : (
            <p className="mt-1 font-medium text-charcoal-500 dark:text-concrete-200/60">
              Not set yet
            </p>
          )}
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-charcoal-500 dark:text-concrete-200/60">
            Project
          </p>
          <p className="mt-1 font-medium">{issue.project.name}</p>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <h3 className="font-medium">Actions</h3>
        </CardHeader>
        <CardBody>
          <IssueActions issueId={issue.id} status={issue.status} role={role} />
        </CardBody>
      </Card>

      {canSubmitCorrectiveAction && (
        <CorrectiveActionForm issueId={issue.id} projectId={issue.projectId} />
      )}

      <Card>
        <CardHeader>
          <h3 className="font-medium">Corrective actions</h3>
        </CardHeader>
        <CardBody>
          <CorrectiveActionList actions={correctiveActionsWithNotes} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h3 className="font-medium">Discussion</h3>
        </CardHeader>
        <CardBody>
          <CommentThread
            issueId={issue.id}
            projectId={issue.projectId}
            comments={issue.comments}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h3 className="font-medium">Timeline</h3>
        </CardHeader>
        <CardBody>
          <TimelineView
            events={issue.timelineEvents.map((event) => ({
              ...event,
              metadata: (event.metadata ?? null) as Record<
                string,
                unknown
              > | null,
            }))}
          />
        </CardBody>
      </Card>
    </div>
  );
}
