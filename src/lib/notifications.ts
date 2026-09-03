import type { Prisma, NotificationType } from "@prisma/client";

/**
 * Minimal notification writer. Wired into the highest-signal events only
 * (issue assigned/reassigned) as a working example of the pattern — extend
 * to corrective-action submission, due-soon/overdue, etc. as a follow-up
 * increment (see AGENTS.md: "Prefer incremental feature building").
 */
export async function notifyUser(
  tx: Prisma.TransactionClient,
  params: { userId: string; type: NotificationType; message: string; link?: string }
) {
  return tx.notification.create({
    data: {
      userId: params.userId,
      type: params.type,
      message: params.message,
      link: params.link,
    },
  });
}
