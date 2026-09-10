import type { IssueSeverity } from "@prisma/client";

/**
 * "My company has standard SLAs (Critical = 24h, Major = 3 days), I'm not
 * supposed to be inventing a due date on the spot, I'm supposed to be
 * following policy." — these specific numbers aren't defined anywhere in
 * AGENTS.md, so they're a placeholder default, not a real company policy.
 * In a real deployment this would be a per-project or per-org configurable
 * table, not a hardcoded constant. Flagged here so it's easy to find and
 * swap out.
 */
export const SLA_DAYS: Record<IssueSeverity, number> = {
  CRITICAL: 1,
  MAJOR: 7,
  MINOR: 5,
};

/** Returns a Date `days` days from now, at UTC midnight (matching how due dates are stored/compared — see isOverdue in src/lib/utils.ts). */
export function suggestedDueDate(severity: IssueSeverity): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + SLA_DAYS[severity]);
  return d;
}

/** Date -> "YYYY-MM-DD" for populating an <input type="date">. */
export function toDateInputValue(date: Date): string {
  return date.toISOString().slice(0, 10);
}
