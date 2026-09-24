import { z } from "zod";

/**
 * Validates either an absolute URL (Vercel Blob / S3) or a relative path (Local fs).
 */
const photoUrlSchema = z
  .string()
  .refine(
    (val) =>
      val.startsWith("/") ||
      val.startsWith("http://") ||
      val.startsWith("https://"),
    { message: "Must be a valid URL or relative upload path." },
  );

/**
 * Unified "log a finding, optionally as an issue" schema, replacing what
 * used to be two separate steps (createFindingSchema then, on a different
 * page, createIssueSchema).
 */
export const logFindingSchema = z
  .object({
    inspectionId: z.string().cuid(),
    type: z.enum(["OBSERVATION", "ISSUE"]),
    description: z.string().trim().min(3, "Description is too short").max(2000),
    category: z.string().trim().max(100).optional(),
    locationNodeId: z.string().cuid().optional(),
    proposedLocation: z
      .object({
        tier1Name: z.string().trim().max(100).optional(),
        tier2Name: z.string().trim().max(100).optional(),
        tier3Name: z.string().trim().max(100).optional(),
        tier4Name: z.string().trim().max(100).optional(),
      })
      .optional(),
    // Tier 5 — always optional, for both work types.
    locationDetail: z.string().trim().max(200).optional(),
    // 🎯 Replaced z.string().url() with photoUrlSchema
    photoUrls: z.array(photoUrlSchema).max(20).default([]),
    // Issue-only field that stays required — see comment above.
    severity: z.enum(["CRITICAL", "MAJOR", "MINOR"]).optional(),
    assignedPicId: z.string().cuid().optional(),
    dueDate: z.coerce.date().optional(),
    // New dropdowns captured at issue logging. Optional at root but
    // enforced to be present when type === ISSUE via refine below.
    rootCause: z
      .enum([
        "SUPERVISION_OF_ENGINEER",
        "WORKMANSHIP",
        "WORK_SEQUENCE_BREAK",
        "DESIGN_ISSUE",
        "MATERIAL_ISSUE",
        "MODIFICATION",
        "FORCE_MAJEURE",
        "OTHER",
        "N_A",
      ])
      .optional(),
    rootCauseOther: z.string().trim().max(200).optional(),
    accountableDepartment: z
      .enum([
        "CONSTRUCTION",
        "MEP",
        "CONTRACT_MANAGEMENT",
        "SUPPLY_CHAIN_MANAGEMENT",
        "DESIGN_EXECUTION",
        "CUSTOMER_EXPERIENCE",
        "OTHER",
        "N_A",
      ])
      .optional(),
    accountableDepartmentOther: z.string().trim().max(200).optional(),
  })
  .refine((d) => d.type !== "ISSUE" || !!d.category, {
    message: "Category is required when logging an issue.",
    path: ["category"],
  })
  .refine((d) => d.type !== "ISSUE" || d.rootCause !== undefined, {
    message: "Root cause is required when logging an issue.",
    path: ["rootCause"],
  })
  .refine(
    (d) =>
      d.type !== "ISSUE" ||
      d.rootCause !== "OTHER" ||
      !!d.rootCauseOther?.trim(),
    {
      message: "Please specify the other root cause.",
      path: ["rootCauseOther"],
    },
  )
  .refine((d) => d.type !== "ISSUE" || d.accountableDepartment !== undefined, {
    message: "Accountable department is required when logging an issue.",
    path: ["accountableDepartment"],
  })
  .refine(
    (d) =>
      d.type !== "ISSUE" ||
      d.accountableDepartment !== "OTHER" ||
      !!d.accountableDepartmentOther?.trim(),
    {
      message: "Please specify the other accountable department.",
      path: ["accountableDepartmentOther"],
    },
  );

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
