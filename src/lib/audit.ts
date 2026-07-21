import type { Prisma } from "@prisma/client";

/**
 * Minimal audit log writer, wired into the issue create/close/reopen/
 * exception-decision actions (the events most likely to matter for a
 * compliance review). Extend to other mutations incrementally — this is
 * deliberately not a global "log every action" interceptor, per AGENTS.md's
 * "keep changes scoped" guidance.
 */
export async function recordAuditLog(
  tx: Prisma.TransactionClient,
  params: { actorId: string; action: string; entityType: string; entityId: string; metadata?: Record<string, unknown> }
) {
  return tx.auditLog.create({
    data: {
      actorId: params.actorId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      metadata: params.metadata ?? undefined,
    },
  });
}
