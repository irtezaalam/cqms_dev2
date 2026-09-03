"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireProjectRole } from "@/lib/session";
import { assertPermission } from "@/lib/permissions";
import { nextNumber } from "@/lib/numbering";
import { parseInput } from "@/lib/parse-input";
import { createInspectionSchema, type CreateInspectionInput } from "@/lib/validations/inspection";

/**
 * "QC creates inspection first" (AGENTS.md, Inspection rules).
 * Number is generated atomically inside the same transaction as the row
 * insert so GVT-INSP-2026-001 is never skipped or duplicated under
 * concurrent submissions.
 */
export async function createInspection(input: CreateInspectionInput) {
  const data = parseInput(createInspectionSchema, input);
  const { user, role } = await requireProjectRole(data.projectId);
  assertPermission(role, "inspection:create");

  // Naming an inspection before you've even started walking the site is
  // backwards — title is optional in the form/schema, and this fills in
  // something genuinely useful (not just a placeholder) when skipped.
  // Previously built from building/floor/zone; inspections no longer carry
  // a location (see the Inspection model's comment in schema.prisma), so
  // this now uses the work type instead.
  const workTypeLabel = data.workType === "FINISHING" ? "Finishing" : "Structural";
  const title =
    data.title ??
    `${workTypeLabel} inspection — ${new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date())}`;

  const inspection = await prisma.$transaction(async (tx) => {
    const number = await nextNumber(tx, data.projectId, "INSPECTION");
    return tx.inspection.create({
      data: {
        number,
        projectId: data.projectId,
        title,
        workType: data.workType,
        scheduledAt: data.scheduledAt,
        createdById: user.id,
      },
    });
  });

  revalidatePath(`/projects/${data.projectId}/inspections`);
  return inspection;
}

export async function completeInspection(inspectionId: string) {
  const inspection = await prisma.inspection.findUniqueOrThrow({
    where: { id: inspectionId },
    select: { projectId: true },
  });
  const { role } = await requireProjectRole(inspection.projectId);
  // Completing an inspection is part of the QC's own workflow; reuse the
  // same grant as creating one rather than introducing a new permission.
  assertPermission(role, "inspection:create");

  const updated = await prisma.inspection.update({
    where: { id: inspectionId },
    data: { completedAt: new Date() },
  });

  // Revalidate BOTH: the list page shows a Completed/In progress badge per
  // card, and the detail page — where this button actually lives — is what
  // needs to refresh for the person who just clicked it. Revalidating only
  // the list (the original bug here) left the page you're looking at stale
  // until you navigated away and back.
  revalidatePath(`/projects/${inspection.projectId}/inspections`);
  revalidatePath(`/projects/${inspection.projectId}/inspections/${inspectionId}`);
  return updated;
}

/**
 * Undoes completeInspection(). There was previously no way to recover from
 * a mis-tap, or from realizing one more finding needs logging after
 * marking an inspection done — the log-finding form is hidden once
 * completedAt is set, with no path back.
 */
export async function reopenInspection(inspectionId: string) {
  const inspection = await prisma.inspection.findUniqueOrThrow({
    where: { id: inspectionId },
    select: { projectId: true },
  });
  const { role } = await requireProjectRole(inspection.projectId);
  assertPermission(role, "inspection:create");

  const updated = await prisma.inspection.update({
    where: { id: inspectionId },
    data: { completedAt: null },
  });

  revalidatePath(`/projects/${inspection.projectId}/inspections`);
  revalidatePath(`/projects/${inspection.projectId}/inspections/${inspectionId}`);
  return updated;
}
