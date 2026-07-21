import { z } from "zod";

/**
 * Unified "log a finding, optionally as an issue" schema, replacing what
 * used to be two separate steps (createFindingSchema then, on a different
 * page, createIssueSchema).
 *
 * severity/assignedPicId/dueDate are deliberately OPTIONAL even when
 * type === "ISSUE" — a QC walking a site doesn't always know the right
 * PIC yet, and due dates usually follow a company SLA the QC shouldn't be
 * inventing on the spot mid-walk. An issue can be captured with just a
 * description, category, and photos; triageIssue() (src/actions/issues.ts)
 * fills in the rest later. Only category stays required-for-issue, since
 * that's something a QC always knows immediately — they're looking right
 * at whatever it is.
 *
 * locationNodeId is optional AT THE SCHEMA LEVEL even for Issues — the
 * real "must reach at least Tier N for this work type" rule can't be
 * checked here, since it depends on a database lookup of the parent
 * Inspection's workType, which a static zod schema has no access to.
 * That check happens in logFinding() itself via
 * assertLocationMeetsMinimumTier() (src/lib/location-tree.ts). This
 * schema only validates the shape (a real node id if provided).
 */
export const logFindingSchema = z
  .object({
    inspectionId: z.string().cuid(),
    type: z.enum(["OBSERVATION", "ISSUE"]),
    description: z.string().trim().min(3, "Description is too short").max(2000),
    category: z.string().trim().max(100).optional(),
    locationNodeId: z.string().cuid().optional(),
    // Tier 5 — always optional, for both work types.
    locationDetail: z.string().trim().max(200).optional(),
    photoUrls: z.array(z.string().url()).max(20).default([]),
    // Issue-only field that stays required — see comment above.
    severity: z.enum(["CRITICAL", "MAJOR", "MINOR"]).optional(),
    assignedPicId: z.string().cuid().optional(),
    dueDate: z.coerce.date().optional(),
  })
  .refine((d) => d.type !== "ISSUE" || !!d.category, {
    message: "Category is required when logging an issue.",
    path: ["category"],
  });

export type LogFindingInput = z.infer<typeof logFindingSchema>;

/**
 * Fills in what logFinding() above allowed to be skipped. Re-callable —
 * not a one-time-only action — so a wrong severity or PIC picked in a
 * hurry can be corrected by triaging again rather than needing a separate
 * "edit" feature for this specific case.
 */
export const triageIssueSchema = z.object({
  issueId: z.string().cuid(),
  severity: z.enum(["CRITICAL", "MAJOR", "MINOR"]),
  assignedPicId: z.string().cuid(),
  dueDate: z.coerce.date(),
});

export type TriageIssueInput = z.infer<typeof triageIssueSchema>;

/**
 * Corrects a Finding's own free-text fields (description/category) after
 * the fact — for the fat-fingered-typo case, not a general-purpose "edit
 * anything anytime". See assertCanEditFinding() in src/actions/findings.ts
 * for the time-boundary this is restricted to.
 */
export const editFindingSchema = z.object({
  findingId: z.string().cuid(),
  description: z.string().trim().min(3, "Description is too short").max(2000),
  category: z.string().trim().max(100).optional(),
});

export type EditFindingInput = z.infer<typeof editFindingSchema>;
