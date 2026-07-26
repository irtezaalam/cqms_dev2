import type { Prisma, TimelineEventType } from "@prisma/client";

/**
 * Timeline immutability (AGENTS.md, "VERY IMPORTANT"):
 *   "Timeline entries: Cannot be edited. Cannot be deleted."
 *
 * This module is the *only* place that should ever write a TimelineEvent.
 * There is deliberately no updateTimelineEvent() or deleteTimelineEvent()
 * exported from anywhere in this codebase — immutability here is enforced
 * by never writing the code path that would violate it, not by a runtime
 * check. If a real audit/compliance requirement shows up later, add a
 * Postgres trigger or row-level security policy that rejects UPDATE/DELETE
 * on timeline_events as a second, DB-enforced layer.
 *
 * Always call this from inside the same `prisma.$transaction` as the state
 * change it's recording, so the event can never be missing for a change
 * that did happen (or present for one that didn't).
 */
export async function recordTimelineEvent(
  tx: Prisma.TransactionClient,
  params: {
    issueId: string;
    type: TimelineEventType;
    actorId: string;
    metadata?: Record<string, unknown>;
  }
) {
  return tx.timelineEvent.create({
    data: {
      issueId: params.issueId,
      type: params.type,
      actorId: params.actorId,
      metadata: params.metadata ?? undefined,
    },
  });
}
