"use server";

import { createIssueRecord } from "@/lib/issue-creation";
import {
    createLocationProposal,
    getProposedLocationTier,
} from "@/lib/location-proposals";
import { assertLocationMeetsMinimumTier } from "@/lib/location-tree";
import { parseInput } from "@/lib/parse-input";
import { assertPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireProjectRole } from "@/lib/session";
import {
    editFindingSchema,
    logFindingSchema,
    type EditFindingInput,
    type LogFindingInput,
} from "@/lib/validations/finding";
import { revalidatePath } from "next/cache";

/**
 * Logs a Finding, and — when type is "ISSUE" — the linked Issue, in a
 * single submission and a single transaction.
 *
 * This replaces what used to be two separate steps on two separate pages:
 * create a Finding here, then get redirected to a whole different route
 * to fill in severity/PIC/due-date and create the Issue. On a real site
 * visit a QC walking one floor typically finds several things in a row;
 * being bounced out of the inspection after every single one made that
 * basic loop painful. Now there's one form, it never navigates away on
 * success, and projectId/inspectionId are always derived server-side from
 * the Inspection row rather than taken as separate client-supplied fields
 * — which also removes the entire "do these IDs actually belong together"
 * validation class that the old standalone createIssue() needed, simply
 * because there's no longer a separate claimed projectId to mismatch.
 *
 * severity/assignedPicId/dueDate are optional even for an Issue — see
 * logFindingSchema for why. An issue created without them needs triage
 * (triageIssue() below) before corrective-action work can really start;
 * the lack of an assigned PIC already blocks submitCorrectiveAction()
 * naturally (its own-issue check can never match a null assignedPicId).
 *
 * Location, unlike severity/PIC/due-date, is NOT deferrable for an Issue —
 * the project-specific location hierarchy spec requires at least the
 * inspection work-type's minimum tier depth to be selected before an
 * Issue can even be created (Tier 1+2 for Structural, all 4 for
 * Finishing). Observations have no location requirement at all.
 */
export async function logFinding(input: LogFindingInput) {
  const data = parseInput(logFindingSchema, input);

  const inspection = await prisma.inspection.findUniqueOrThrow({
    where: { id: data.inspectionId },
    select: { projectId: true, workType: true },
  });

  const { user, role } = await requireProjectRole(inspection.projectId);
  assertPermission(role, "finding:create");
  if (data.type === "ISSUE") {
    assertPermission(role, "issue:create");
  }

  // assignedPicId still arrives as client input (a dropdown selection), so
  // — unlike projectId/inspectionId above — it still needs a real check:
  // confirm whoever was picked is actually a PIC on this project. Only
  // runs when a PIC was actually provided; skipping triage fields entirely
  // is a normal, supported path now.
  if (data.type === "ISSUE" && data.assignedPicId) {
    const picMembership = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId: inspection.projectId,
          userId: data.assignedPicId,
        },
      },
      select: { role: true },
    });
    if (!picMembership || picMembership.role !== "PIC") {
      throw new Error("The assigned user is not a PIC on this project.");
    }
  }

  // locationNodeId arrives as client input (a dropdown selection) too, so
  // it needs the same kind of check: confirm the node actually belongs to
  // this project (not a different one), and — for Issues specifically —
  // that its tier meets this inspection's work-type minimum. This is also
  // where "location must be selected from the hierarchy assigned to THAT
  // project" is enforced: a node from a different project can never be
  // selected in the first place, since the picker only ever queries
  // getLocationChildren() scoped to this project (see
  // src/actions/locations.ts), but the server never trusts the client
  // sent a node it was actually shown.
  let resolvedLocationTier: number | null = null;
  if (data.locationNodeId) {
    const node = await prisma.locationNode.findUniqueOrThrow({
      where: { id: data.locationNodeId },
    });
    if (node.projectId !== inspection.projectId) {
      throw new Error("This location does not belong to the current project.");
    }
    resolvedLocationTier = node.tier;
  }

  if (data.locationNodeId && data.proposedLocation) {
    throw new Error(
      "Choose an existing location or enter a proposed location, not both.",
    );
  }
  if (data.proposedLocation) {
    assertPermission(role, "location:propose");
    const proposedTier = getProposedLocationTier(data.proposedLocation);
    if (data.type === "ISSUE") {
      assertLocationMeetsMinimumTier(inspection.workType, proposedTier!);
    }
  }

  if (data.type === "ISSUE" && !data.proposedLocation) {
    if (resolvedLocationTier === null) {
      throw new Error(
        "A location must be selected before an issue can be logged.",
      );
    }
    assertLocationMeetsMinimumTier(inspection.workType, resolvedLocationTier);
  }

  const result = await prisma.$transaction(async (tx) => {
    const proposal = data.proposedLocation
      ? await createLocationProposal(tx, {
          projectId: inspection.projectId,
          proposedById: user.id,
          names: data.proposedLocation,
          locationDetail: data.locationDetail,
        })
      : null;
    const finding = await tx.finding.create({
      data: {
        inspectionId: data.inspectionId,
        type: data.type,
        description: data.description,
        category: data.category,
        locationNodeId: data.locationNodeId,
        locationProposalId: proposal?.id,
        locationDetail: data.locationDetail,
        createdById: user.id,
        attachments: {
          create: (data.photoUrls ?? []).map((url) => ({
            url,
            type: "PHOTO" as const,
            uploadedById: user.id,
          })),
        },
      },
      include: { attachments: true },
    });

    if (data.type !== "ISSUE") {
      return { finding, issue: null };
    }

    // Validated above: data.locationNodeId is guaranteed non-null here for
    // an Issue (the throw above would have already stopped execution).
    const issue = await createIssueRecord(tx, {
      projectId: inspection.projectId,
      inspectionId: data.inspectionId,
      findingId: finding.id,
      category: data.category!,
      severity: data.severity,
      locationNodeId: data.locationNodeId,
      locationProposalId: proposal?.id,
      locationDetail: data.locationDetail,
      rootCause: data.rootCause,
      rootCauseOther: data.rootCauseOther,
      accountableDepartment: data.accountableDepartment,
      accountableDepartmentOther: data.accountableDepartmentOther,
      assignedPicId: data.assignedPicId,
      dueDate: data.dueDate,
      actorId: user.id,
    });

    return { finding, issue };
  });

  revalidatePath(
    `/projects/${inspection.projectId}/inspections/${data.inspectionId}`,
  );
  if (result.issue) {
    revalidatePath(`/projects/${inspection.projectId}`);
    revalidatePath("/issues");
  }
  return result;
}

/**
 * Corrects a Finding's description/category after the fact — the
 * fat-fingered-typo case, not a general "edit anything anytime" feature.
 * Bounded to while the parent inspection is still open: once an
 * inspection is marked complete, its findings are part of a finished
 * record rather than a still-in-progress capture session.
 */
export async function editFinding(input: EditFindingInput) {
  const data = parseInput(editFindingSchema, input);

  const finding = await prisma.finding.findUniqueOrThrow({
    where: { id: data.findingId },
    select: {
      inspectionId: true,
      inspection: { select: { projectId: true, completedAt: true } },
    },
  });

  const { user, role } = await requireProjectRole(finding.inspection.projectId);
  assertPermission(role, "finding:edit");

  if (finding.inspection.completedAt) {
    throw new Error(
      "This inspection is already marked complete — its findings can no longer be edited.",
    );
  }

  const updated = await prisma.finding.update({
    where: { id: data.findingId },
    data: { description: data.description, category: data.category },
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "finding.edited",
      entityType: "Finding",
      entityId: data.findingId,
    },
  });

  revalidatePath(
    `/projects/${finding.inspection.projectId}/inspections/${finding.inspectionId}`,
  );
  return updated;
}
