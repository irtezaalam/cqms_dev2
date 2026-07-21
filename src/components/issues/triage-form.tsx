"use client";

import { useState, useTransition } from "react";
import { triageIssue } from "@/actions/issues";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export interface PicOption {
  id: string;
  name: string;
  trade?: string | null;
}

/**
 * Shown on the issue detail page whenever severity/PIC/due-date is still
 * missing — fills in what logFinding() allowed a QC to skip in the field.
 * Also doubles as the "fix a wrong severity/PIC picked in a hurry" path:
 * triageIssue() is re-callable, so this same form works for correcting an
 * already-triaged issue too (see canChangeAssignment below).
 */
export function TriageForm({
  issueId,
  currentSeverity,
  currentPicId,
  currentDueDate,
  picOptions,
}: {
  issueId: string;
  currentSeverity: "CRITICAL" | "MAJOR" | "MINOR" | null;
  currentPicId: string | null;
  currentDueDate: Date | string | null;
  picOptions: PicOption[];
}) {
  const [severity, setSeverity] = useState<"CRITICAL" | "MAJOR" | "MINOR">(currentSeverity ?? "MAJOR");
  const [assignedPicId, setAssignedPicId] = useState(currentPicId ?? picOptions[0]?.id ?? "");
  const [dueDate, setDueDate] = useState(
    currentDueDate ? new Date(currentDueDate).toISOString().slice(0, 10) : ""
  );
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  const needsTriage = !currentSeverity || !currentPicId || !currentDueDate;
  const canSubmit = assignedPicId && dueDate;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      try {
        await triageIssue({ issueId, severity, assignedPicId, dueDate: new Date(dueDate) });
        setSuccess(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save triage.");
      }
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={
        needsTriage
          ? "space-y-3 rounded-md border border-site-orange/30 bg-site-orange/5 p-4"
          : "space-y-3 rounded-md border border-charcoal-900/10 p-4 dark:border-white/10"
      }
    >
      <p className="text-sm font-medium">{needsTriage ? "This issue needs triage" : "Triage"}</p>
      {needsTriage && (
        <p className="text-xs text-charcoal-600 dark:text-concrete-200/70">
          Logged in the field without a severity, assigned PIC, or due date. Fill these in to move it forward.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
            Severity
          </label>
          <Select value={severity} onChange={(e) => setSeverity(e.target.value as typeof severity)}>
            <option value="CRITICAL">Critical</option>
            <option value="MAJOR">Major</option>
            <option value="MINOR">Minor</option>
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
            Assigned PIC
          </label>
          <Select value={assignedPicId} onChange={(e) => setAssignedPicId(e.target.value)}>
            {picOptions.length === 0 && <option value="">No PIC on this project yet</option>}
            {picOptions.map((pic) => (
              <option key={pic.id} value={pic.id}>
                {pic.trade ? `${pic.name} — ${pic.trade}` : pic.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
            Due date
          </label>
          <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </div>
      </div>

      {error && <p className="text-sm text-site-red">{error}</p>}
      {success && !error && <p className="text-sm text-site-green">Saved.</p>}
      <Button type="submit" size="sm" disabled={isPending || !canSubmit}>
        {isPending ? "Saving…" : needsTriage ? "Complete triage" : "Update"}
      </Button>
    </form>
  );
}
