import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge Tailwind class lists safely (handles conflicting utility classes). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Display helper: "GVT-QA-2026-001" -> "GVT-QA-2026-001" with letter-spacing applied via CSS, this just normalizes case. */
export function formatCode(code: string) {
  return code.toUpperCase();
}

/**
 * Dates are formatted with a fixed timeZone for two reasons:
 *  1. Some of these (e.g. comment timestamps in CommentThread) render
 *     inside Client Components, which means the same value gets formatted
 *     once during server rendering and again during client hydration. If
 *     the server and the viewer's browser are in different timezones,
 *     Intl.DateTimeFormat without an explicit timeZone produces two
 *     different strings for the same Date — a hydration mismatch.
 *  2. It gives isOverdue() below a single, consistent definition of "what
 *     day is it" to compare due dates against, instead of drifting with
 *     wherever the code happens to run.
 * The tradeoff is real: this shows UTC, not the viewer's local time. A
 * proper fix needs a per-user timezone preference; this just makes the
 * display consistent rather than solving that.
 */
const DISPLAY_TIMEZONE = "UTC";

export function formatDate(date: Date | string) {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    timeZone: DISPLAY_TIMEZONE,
  }).format(d);
}

export function formatDateTime(date: Date | string) {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: DISPLAY_TIMEZONE,
    timeZoneName: "short",
  }).format(d);
}

/**
 * Due dates are calendar days, not exact moments — a date picked via
 * <input type="date"> parses as UTC midnight at the *start* of that day.
 * Comparing exact timestamps (the old implementation: `d.getTime() <
 * Date.now()`) meant something "due today" already showed as overdue from
 * the very first hour of that UTC day. This instead treats a due date as
 * covering the whole day: not overdue until the day *after* it has begun,
 * matching the UTC "today" that formatDate/formatDateTime above now also
 * use consistently.
 */
export function isOverdue(dueDate: Date | string) {
  const d = typeof dueDate === "string" ? new Date(dueDate) : dueDate;
  const endOfDueDay = new Date(d);
  endOfDueDay.setUTCDate(endOfDueDay.getUTCDate() + 1);
  return Date.now() >= endOfDueDay.getTime();
}
