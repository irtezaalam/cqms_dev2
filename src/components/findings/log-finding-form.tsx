"use client";

import { useRef, useState, useTransition } from "react";
import { logFinding } from "@/actions/findings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { CameraCapture } from "@/components/camera/camera-capture";
import { LocationPicker, type TierLabels, type LocationChain } from "@/components/locations/location-picker";
import { suggestedDueDate, toDateInputValue, SLA_DAYS } from "@/lib/sla";
import { minimumRequiredTier } from "@/lib/location-tree";

export interface PicOption {
  id: string;
  name: string;
  trade?: string | null;
}

const DEFER_PIC = "__defer__";

/**
 * Logs an Observation or Issue without ever leaving the inspection page.
 *
 * Location behavior (per the project-specific location hierarchy spec):
 *  - Tiers 1-4 are picked via LocationPicker, whose cascading dropdowns
 *    are scoped to this project only.
 *  - Tier 5 is a plain free-text input, always optional for both work
 *    types.
 *  - For Issues, the selected tier must meet the inspection's work-type
 *    minimum (Tier 1+2 for Structural, all 4 for Finishing) — checked
 *    client-side here for instant feedback via canSubmit, and re-checked
 *    server-side in logFinding() via assertLocationMeetsMinimumTier(),
 *    which is the actual enforcement point.
 *  - Tiers 1-4 are STICKY across consecutive submissions within one
 *    inspection: unlike every other field, LocationPicker is never reset
 *    after a successful submit, so whatever was last selected (from the
 *    initial sticky default, or from the QC changing it) simply carries
 *    forward as-is — ideal for a walking inspection where consecutive
 *    findings are usually in the same spot. Tier 5 (locationDetail) DOES
 *    reset every time, since "Near Window 02" describing one specific
 *    finding is unlikely to also describe the next one.
 *  - Observations have no location requirement at all — only Issues do.
 */
export function LogFindingForm({
  inspectionId,
  projectId,
  workType,
  tierLabels,
  initialLocationChain,
  picOptions,
}: {
  inspectionId: string;
  projectId: string;
  workType: "FINISHING" | "STRUCTURAL";
  tierLabels: TierLabels;
  initialLocationChain?: LocationChain;
  picOptions: PicOption[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [type, setType] = useState<"OBSERVATION" | "ISSUE">("OBSERVATION");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [locationNodeId, setLocationNodeId] = useState<string | null>(null);
  const [locationTier, setLocationTier] = useState<number | null>(null);
  const [locationDetail, setLocationDetail] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [severity, setSeverity] = useState<"CRITICAL" | "MAJOR" | "MINOR">("MAJOR");
  const [assignedPicId, setAssignedPicId] = useState(picOptions.length > 0 ? DEFER_PIC : "");
  const [dueDate, setDueDate] = useState(toDateInputValue(suggestedDueDate("MAJOR")));
  const [dueDateTouched, setDueDateTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastLogged, setLastLogged] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  /**
   * Without this, the green "Issue logged" confirmation from the PREVIOUS
   * submission stays on screen the entire time the QC is composing the
   * NEXT one. Every field setter below goes through this instead of being
   * called directly, so touching anything in the form clears the old
   * confirmation immediately.
   */
  function set<T>(setter: (v: T) => void, value: T) {
    if (lastLogged) setLastLogged(null);
    setter(value);
  }

  function handleSeverityChange(next: "CRITICAL" | "MAJOR" | "MINOR") {
    set(setSeverity, next);
    if (!dueDateTouched) {
      setDueDate(toDateInputValue(suggestedDueDate(next)));
    }
  }

  const isIssue = type === "ISSUE";
  const requiredTier = minimumRequiredTier(workType);
  const locationMeetsMinimum = locationTier !== null && locationTier >= requiredTier;
  const canSubmit =
    description.trim().length >= 3 &&
    (!isIssue || (category.trim().length > 0 && locationMeetsMinimum));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setError("You're offline. This entry hasn't been saved — reconnect and submit again.");
      return;
    }

    const picked = assignedPicId === DEFER_PIC ? undefined : assignedPicId || undefined;

    startTransition(async () => {
      try {
        const result = await logFinding({
          inspectionId,
          type,
          description,
          category: category || undefined,
          locationNodeId: locationNodeId ?? undefined,
          locationDetail: locationDetail || undefined,
          photoUrls: photos,
          severity: isIssue ? severity : undefined,
          assignedPicId: isIssue ? picked : undefined,
          dueDate: isIssue && dueDate ? new Date(dueDate) : undefined,
        });

        setLastLogged(result.issue ? `Issue ${result.issue.number} logged.` : "Observation logged.");
        // Reset everything EXCEPT the location tiers (LocationPicker's own
        // internal state, untouched here) — that's what makes it sticky.
        // locationDetail (Tier 5) DOES reset, unlike Tier 1-4.
        setType("OBSERVATION");
        setDescription("");
        setCategory("");
        setLocationDetail("");
        setPhotos([]);
        setSeverity("MAJOR");
        setAssignedPicId(picOptions.length > 0 ? DEFER_PIC : "");
        setDueDate(toDateInputValue(suggestedDueDate("MAJOR")));
        setDueDateTouched(false);

        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (err) {
        setLastLogged(null);
        setError(err instanceof Error ? err.message : "Could not log this finding.");
      }
    });
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="space-y-3 rounded-md border border-charcoal-900/10 p-4 dark:border-white/10"
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">Log a finding</p>
        <div className="flex gap-1">
          <TypeButton active={type === "OBSERVATION"} onClick={() => set(setType, "OBSERVATION")} label="Observation" />
          <TypeButton active={type === "ISSUE"} onClick={() => set(setType, "ISSUE")} label="Issue" />
        </div>
      </div>

      <Textarea
        value={description}
        onChange={(e) => set(setDescription, e.target.value)}
        placeholder="What did you see?"
        rows={3}
      />

      <div>
        <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
          Location {isIssue && <span className="text-site-red">*</span>}
        </label>
        <LocationPicker
          projectId={projectId}
          tierLabels={tierLabels}
          initialChain={initialLocationChain}
          onChange={(id, tier) => {
            if (lastLogged) setLastLogged(null);
            setLocationNodeId(id);
            setLocationTier(tier);
          }}
        />
        {isIssue && !locationMeetsMinimum && (
          <p className="mt-1 text-xs text-site-red">
            {workType === "FINISHING"
              ? `Select all four location tiers to log a finishing-works issue.`
              : `Select at least the first two location tiers to log a structural-works issue.`}
          </p>
        )}
        <Input
          value={locationDetail}
          onChange={(e) => set(setLocationDetail, e.target.value)}
          placeholder='Precise detail (optional) — e.g. "Near Window 02"'
          className="mt-2"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
          Category {isIssue && <span className="text-site-red">*</span>}
        </label>
        <Input
          value={category}
          onChange={(e) => set(setCategory, e.target.value)}
          placeholder="e.g. Waterproofing"
        />
      </div>

      {isIssue && (
        <div className="space-y-3 rounded-md bg-site-orange/5 p-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
              Severity
            </label>
            <Select value={severity} onChange={(e) => handleSeverityChange(e.target.value as typeof severity)}>
              <option value="CRITICAL">Critical</option>
              <option value="MAJOR">Major</option>
              <option value="MINOR">Minor</option>
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
              Assigned PIC
            </label>
            <Select value={assignedPicId} onChange={(e) => set(setAssignedPicId, e.target.value)}>
              <option value={DEFER_PIC}>Assign later</option>
              {picOptions.map((pic) => (
                <option key={pic.id} value={pic.id}>
                  {pic.trade ? `${pic.name} — ${pic.trade}` : pic.name}
                </option>
              ))}
            </Select>
            {picOptions.length === 0 && (
              <p className="mt-1 text-xs text-charcoal-500 dark:text-concrete-200/60">
                No PIC on this project yet — this issue will need triage later.
              </p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
              Due date
            </label>
            <Input
              type="date"
              value={dueDate}
              onChange={(e) => {
                setDueDateTouched(true);
                set(setDueDate, e.target.value);
              }}
            />
            <p className="mt-1 text-xs text-charcoal-500 dark:text-concrete-200/60">
              {dueDateTouched ? (
                <>
                  Manually set.{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setDueDateTouched(false);
                      set(setDueDate, toDateInputValue(suggestedDueDate(severity)));
                    }}
                    className="underline"
                  >
                    Use SLA suggestion
                  </button>
                </>
              ) : (
                `Suggested from SLA: ${severity.charAt(0) + severity.slice(1).toLowerCase()} = ${SLA_DAYS[severity]} day${SLA_DAYS[severity] === 1 ? "" : "s"}. Edit if needed.`
              )}
            </p>
          </div>
        </div>
      )}

      <CameraCapture
        projectId={projectId}
        category={category.trim() ? category.toLowerCase().replace(/\s+/g, "-") : "findings"}
        value={photos}
        onChange={(urls) => set(setPhotos, urls)}
      />

      {error && <p className="text-sm text-site-red">{error}</p>}
      {lastLogged && !error && <p className="text-sm text-site-green">{lastLogged}</p>}

      <Button type="submit" disabled={isPending || !canSubmit}>
        {isPending ? "Logging…" : isIssue ? "Log issue" : "Log observation"}
      </Button>
    </form>
  );
}

function TypeButton({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={
        active
          ? "rounded-sm bg-charcoal-900 px-2.5 py-1 text-xs font-medium text-white dark:bg-white dark:text-charcoal-900"
          : "rounded-sm bg-charcoal-900/5 px-2.5 py-1 text-xs font-medium text-charcoal-700 hover:bg-charcoal-900/10 dark:bg-white/5 dark:text-concrete-200/80 dark:hover:bg-white/10"
      }
    >
      {label}
    </button>
  );
}
