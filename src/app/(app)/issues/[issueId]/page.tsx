import { notFound } from "next/navigation";
import { getIssueDetail, getProjectPics } from "@/lib/queries";
import { requireProjectAccess } from "@/lib/session";
import { IdPlate } from "@/components/ui/id-plate";
import { SeverityBadge } from "@/components/issues/severity-badge";
import { IssueStatusBadge } from "@/components/issues/issue-status-badge";
import { IssueActions } from "@/components/issues/issue-actions";
import { ReassignPicControl } from "@/components/issues/reassign-pic-control";
import { TriageForm } from "@/components/issues/triage-form";
import { LocationBreadcrumb } from "@/components/locations/location-breadcrumb";
import { CorrectiveActionList } from "@/components/corrective-actions/corrective-action-list";
import { CorrectiveActionForm } from "@/components/corrective-actions/corrective-action-form";
import { CommentThread } from "@/components/comments/comment-thread";
import { TimelineView } from "@/components/timeline/timeline-view";
import { PhotoGallery } from "@/components/photo-gallery/photo-gallery";
import { Card, CardHeader, CardBody } from "@/components/ui/card";
import { formatDate, formatDateTime, isOverdue, cn } from "@/lib/utils";

export default async function IssueDetailPage({ params }: { params: Promise<{ issueId: string }> }) {
  const { issueId } = await params;

  const issue = await getIssueDetail(issueId);
  if (!issue) notFound();

  const { user, role } = await requireProjectAccess(issue.projectId);
  const overdue = issue.status !== "CLOSED" && !!issue.dueDate && isOverdue(issue.dueDate);
  const needsTriage = !issue.severity || !issue.assignedPicId || !issue.dueDate;
  const canTriage = (role === "QC" || role === "ADMIN") && issue.status !== "CLOSED";
  const canSubmitCorrectiveAction =
    !needsTriage &&
    (role === "ADMIN" || (role === "PIC" && issue.assignedPicId === user.id)) &&
    ["OPEN", "IN_PROGRESS", "REOPENED", "EXCEPTION_REJECTED"].includes(issue.status);
  const canReassign = (role === "QC" || role === "ADMIN") && issue.status !== "CLOSED" && !needsTriage;
  const picOptions = canTriage ? await getProjectPics(issue.projectId) : [];

 const nextActionLabel = needsTriage
   ? "Triage required"
   : issue.status === "PENDING_VERIFICATION"
     ? "Pending QC verification"
     : issue.status === "EXCEPTION_REQUESTED"
       ? "Exception under review"
       : issue.status === "CLOSED"
         ? "Closed"
         : issue.status === "REOPENED"
           ? "Reopened"
           : "Active issue";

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
   if (event.type === "CORRECTIVE_ACTION_SUBMITTED" && meta?.correctiveActionId) {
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

 const evidenceCount = findingPhotos.length + issue.correctiveActions.reduce((total, ca) => total + ca.attachments.length, 0);

 return (
   <div className="space-y-6">
     <div className="rounded-lg border border-charcoal-900/10 bg-white p-4 dark:border-white/10 dark:bg-charcoal-900 md:p-5">
       <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
         <div className="space-y-3">
           <div className="flex flex-wrap items-center gap-2">
             <IdPlate>{issue.number}</IdPlate>
             <span className={cn(
               "inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide",
               issue.status === "CLOSED"
                 ? "bg-site-green/10 text-site-green"
                 : issue.status === "PENDING_VERIFICATION" || issue.status === "EXCEPTION_REQUESTED"
                   ? "bg-site-amber/15 text-site-amber"
                   : "bg-site-orange/10 text-site-orange-dark dark:text-site-orange"
             )}>
               {nextActionLabel}
             </span>
           </div>

           <div>
             <h1 className="font-display text-3xl font-bold tracking-wide">{issue.category}</h1>
             <p className="mt-1 text-sm text-charcoal-600 dark:text-concrete-200/70">
               <LocationBreadcrumb node={issue.locationNode} detail={issue.locationDetail} />
             </p>
           </div>

           {issue.finding?.description && (
             <p className="max-w-3xl text-sm text-charcoal-700 dark:text-concrete-200/90">
               {issue.finding.description}
             </p>
           )}
         </div>

         <div className="flex flex-wrap items-center gap-2 xl:justify-end">
           <IssueStatusBadge status={issue.status} />
           <SeverityBadge severity={issue.severity} />
         </div>
       </div>

       {needsTriage && (
         <div className="mt-4 rounded-md border border-site-orange/30 bg-site-orange/5 px-3 py-2 text-sm text-site-orange-dark dark:border-site-orange/40 dark:bg-site-orange/10 dark:text-site-orange">
           Triage is still open: assign a PIC, set a due date, and confirm the severity before this issue is ready for full workflow.
         </div>
       )}

       {issue.status === "PENDING_VERIFICATION" && (
         <div className="mt-3 rounded-md border border-site-amber/30 bg-site-amber/10 px-3 py-2 text-sm text-amber-700 dark:border-site-amber/40 dark:text-site-amber">
           Corrective action submitted and awaiting QC verification.
         </div>
       )}

       <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
         <div className="rounded-md border border-charcoal-900/10 bg-charcoal-900/[0.02] p-3 dark:border-white/10 dark:bg-white/[0.02]">
           <p className="text-[10px] font-semibold uppercase tracking-wide text-charcoal-500 dark:text-concrete-200/60">Assigned PIC</p>
           <p className="mt-2 font-medium">{issue.assignedPic?.name ?? "Unassigned"}</p>
         </div>
         <div className="rounded-md border border-charcoal-900/10 bg-charcoal-900/[0.02] p-3 dark:border-white/10 dark:bg-white/[0.02]">
           <p className="text-[10px] font-semibold uppercase tracking-wide text-charcoal-500 dark:text-concrete-200/60">Due date</p>
           <p className={cn("mt-2 font-medium", overdue && "text-site-red")}>{issue.dueDate ? `${formatDate(issue.dueDate)}${overdue ? " · Overdue" : ""}` : "Not set yet"}</p>
         </div>
         <div className="rounded-md border border-charcoal-900/10 bg-charcoal-900/[0.02] p-3 dark:border-white/10 dark:bg-white/[0.02]">
           <p className="text-[10px] font-semibold uppercase tracking-wide text-charcoal-500 dark:text-concrete-200/60">Inspection</p>
           <p className="mt-2 font-medium"><IdPlate>{issue.inspection.number}</IdPlate></p>
         </div>
         <div className="rounded-md border border-charcoal-900/10 bg-charcoal-900/[0.02] p-3 dark:border-white/10 dark:bg-white/[0.02]">
           <p className="text-[10px] font-semibold uppercase tracking-wide text-charcoal-500 dark:text-concrete-200/60">Evidence</p>
           <p className="mt-2 font-medium">{evidenceCount} files</p>
         </div>
       </div>
     </div>

     {findingPhotos.length > 0 && (
       <Card>
         <CardHeader>
           <h3 className="font-medium">Original inspection photos</h3>
         </CardHeader>
         <CardBody>
           <PhotoGallery urls={findingPhotos.map((a) => a.url)} />
         </CardBody>
       </Card>
     )}

     <div className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.75fr)]">
       <div className="space-y-6">
         {needsTriage && canTriage && (
           <TriageForm
             issueId={issue.id}
             currentSeverity={issue.severity}
             currentPicId={issue.assignedPicId}
             currentDueDate={issue.dueDate}
             picOptions={picOptions}
           />
         )}

         <Card>
           <CardHeader>
             <h3 className="font-medium">QC actions</h3>
           </CardHeader>
           <CardBody>
             <IssueActions issueId={issue.id} status={issue.status} role={role} />
           </CardBody>
         </Card>

         {canSubmitCorrectiveAction && (
           <CorrectiveActionForm
             issueId={issue.id}
             projectId={issue.projectId}
           />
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
             <CommentThread issueId={issue.id} projectId={issue.projectId} comments={issue.comments} />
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
                 metadata: (event.metadata ?? null) as Record<string, unknown> | null,
               }))}
             />
           </CardBody>
         </Card>
       </div>

       <div className="space-y-6">
         <Card className="xl:sticky xl:top-4">
           <CardHeader>
             <h3 className="font-medium">Issue snapshot</h3>
           </CardHeader>
           <CardBody className="space-y-3 text-sm">
             <div className="flex items-center justify-between gap-3 border-b border-charcoal-900/10 pb-2 dark:border-white/10">
               <span className="text-charcoal-500 dark:text-concrete-200/60">Project</span>
               <span className="font-medium text-right">{issue.project.name}</span>
             </div>
             <div className="flex items-center justify-between gap-3 border-b border-charcoal-900/10 pb-2 dark:border-white/10">
               <span className="text-charcoal-500 dark:text-concrete-200/60">Severity</span>
               <span className="font-medium"><SeverityBadge severity={issue.severity} /></span>
             </div>
             <div className="flex items-center justify-between gap-3 border-b border-charcoal-900/10 pb-2 dark:border-white/10">
               <span className="text-charcoal-500 dark:text-concrete-200/60">Assigned PIC</span>
               <span className="font-medium text-right">{issue.assignedPic?.name ?? "Unassigned"}</span>
             </div>
             <div className="flex items-center justify-between gap-3 border-b border-charcoal-900/10 pb-2 dark:border-white/10">
               <span className="text-charcoal-500 dark:text-concrete-200/60">Due date</span>
               <span className={cn("font-medium text-right", overdue && "text-site-red")}>{issue.dueDate ? formatDate(issue.dueDate) : "Not set"}</span>
             </div>
             <div className="flex items-center justify-between gap-3 border-b border-charcoal-900/10 pb-2 dark:border-white/10">
               <span className="text-charcoal-500 dark:text-concrete-200/60">Last update</span>
               <span className="font-medium text-right">{formatDateTime(issue.updatedAt)}</span>
             </div>
             <div className="flex items-center justify-between gap-3">
               <span className="text-charcoal-500 dark:text-concrete-200/60">Location</span>
               <span className="font-medium text-right"><LocationBreadcrumb node={issue.locationNode} detail={issue.locationDetail} /></span>
             </div>
           </CardBody>
         </Card>

         {canReassign && issue.assignedPic && picOptions.length > 0 && (
           <Card>
             <CardHeader>
               <h3 className="font-medium">Reassign PIC</h3>
             </CardHeader>
             <CardBody>
               <ReassignPicControl issueId={issue.id} currentPicId={issue.assignedPic.id} picOptions={picOptions} />
             </CardBody>
           </Card>
         )}
       </div>
     </div>
   </div>
 );
}
