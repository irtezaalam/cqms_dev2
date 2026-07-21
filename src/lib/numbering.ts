import type { Prisma, NumberSequenceType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Numbering system (AGENTS.md, STRICT):
 *   Inspection: GVT-INSP-2026-001
 *   Issue:      GVT-QA-2026-001
 *   Rule: never use the full project name in IDs — only the project code.
 *
 * Numbers are project + calendar-year scoped and assigned atomically via a
 * NumberSequence row, so two concurrent submissions on the same project can
 * never receive the same number (no "select count(*) then format" race).
 */

const SEGMENT: Record<NumberSequenceType, string> = {
  INSPECTION: "INSP",
  ISSUE: "QA",
};

const PAD_LENGTH = 3;

/**
 * Must be called from within an existing `prisma.$transaction(...)` so the
 * increment and the row that consumes the number commit atomically. Pass
 * the transaction client (`tx`), not the top-level `prisma` client.
 */
export async function nextNumber(
  tx: Prisma.TransactionClient,
  projectId: string,
  type: NumberSequenceType
): Promise<string> {
  const project = await tx.project.findUniqueOrThrow({
    where: { id: projectId },
    select: { code: true },
  });

  const year = new Date().getFullYear();

  const sequence = await tx.numberSequence.upsert({
    where: { projectId_year_type: { projectId, year, type } },
    create: { projectId, year, type, lastNumber: 1 },
    update: { lastNumber: { increment: 1 } },
  });

  const padded = String(sequence.lastNumber).padStart(PAD_LENGTH, "0");
  return `${project.code}-${SEGMENT[type]}-${year}-${padded}`;
}

/** Convenience wrapper for call sites that don't already have a transaction open. */
export async function generateNumberStandalone(
  projectId: string,
  type: NumberSequenceType
): Promise<string> {
  return prisma.$transaction((tx) => nextNumber(tx, projectId, type));
}
