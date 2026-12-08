"use client";

import { logFinding } from "@/actions/findings";
import { CameraCapture } from "@/components/camera/camera-capture";
import {
  LocationPicker,
  type LocationChain,
  type TierLabels,
} from "@/components/locations/location-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { minimumRequiredTier } from "@/lib/location-tree";
import { SLA_DAYS, suggestedDueDate, toDateInputValue } from "@/lib/sla";
import { useRef, useState, useTransition } from "react";

export interface PicOption {
  id: string;
  name: string;
  trade?: string | null;
}

const DEFER_PIC = "__defer__";

const WORK_TRADES = [
  "Surveying",
  "Layout",
  "Piling",
  "Sheet Piling",
  "Earthwork",
  "Bracing",
  "Shuttering/Formwork",
  "Rebar",
  "Concreting",
  "Brick Work",
  "Plaster Work",
  "Waterproofing",
  "Rendering",
  "MS Work",
  "Wooden Work",
  "Tile Work",
  "Marble Work",
  "Ceiling Work",
  "Paint Work",
  "Plumbing",
  "Electrical",
  "Fire Fighting",
  "Fire Alarm/ELV",
  "HVAC",
  "Gas Riser",
  "Landscaping",
  "HSE",
  "Other",
] as const;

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
  const [type, setType] = useState<"OBSERVATION" | "ISSUE">("ISSUE");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [customTrade, setCustomTrade] = useState("");
  const [locationNodeId, setLocationNodeId] = useState<string | null>(null);
  const [locationTier, setLocationTier] = useState<number | null>(null);
  const [isProposingLocation, setIsProposingLocation] = useState(false);
  const [proposedLocation, setProposedLocation] = useState({
    tier1Name: "",
    tier2Name: "",
    tier3Name: "",
    tier4Name: "",
  });
  const [locationDetail, setLocationDetail] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [severity, setSeverity] = useState<"CRITICAL" | "MAJOR" | "MINOR">(
    "MAJOR",
  );
  const [rootCause, setRootCause] = useState<
    | "SUPERVISION_OF_ENGINEER"
    | "WORKMANSHIP"
    | "WORK_SEQUENCE_BREAK"
    | "DESIGN_ISSUE"
    | "MATERIAL_ISSUE"
    | "MODIFICATION"
    | "FORCE_MAJEURE"
    | "OTHER"
    | "N_A"
  >("N_A");
  const [rootCauseOther, setRootCauseOther] = useState("");
  const [accountableDepartment, setAccountableDepartment] = useState<
    | "CONSTRUCTION"
    | "MEP"
    | "CONTRACT_MANAGEMENT"
    | "SUPPLY_CHAIN_MANAGEMENT"
    | "DESIGN_EXECUTION"
    | "CUSTOMER_EXPERIENCE"
    | "OTHER"
    | "N_A"
  >("N_A");
  const [accountableDepartmentOther, setAccountableDepartmentOther] =
    useState("");

  // Select first PIC by default if picOptions are provided
  const defaultPicId = picOptions[0]?.id ?? DEFER_PIC;
  const [assignedPicId, setAssignedPicId] = useState(defaultPicId);

  const [dueDate, setDueDate] = useState(
    toDateInputValue(suggestedDueDate("MAJOR")),
  );
  const [dueDateTouched, setDueDateTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastLogged, setLastLogged] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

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
  const proposedTier = [
    proposedLocation.tier1Name,
    proposedLocation.tier2Name,
    proposedLocation.tier3Name,
    proposedLocation.tier4Name,
  ].reduce((deepest, name, index) => (name.trim() ? index + 1 : deepest), 0);
  const selectedLocationTier = isProposingLocation
    ? proposedTier
    : locationTier;
  const locationMeetsMinimum =
    selectedLocationTier !== null && selectedLocationTier >= requiredTier;

  const finalCategory =
    category === "Other"
      ? customTrade.trim()
        ? `Other: ${customTrade.trim()}`
        : ""
      : category;

  const rootCauseReady =
    rootCause !== "OTHER" || rootCauseOther.trim().length > 0;
  const accountableDepartmentReady =
    accountableDepartment !== "OTHER" ||
    accountableDepartmentOther.trim().length > 0;

  const canSubmit =
    description.trim().length >= 3 &&
    (!isIssue ||
      (finalCategory.length > 0 &&
        locationMeetsMinimum &&
        rootCauseReady &&
        accountableDepartmentReady));
  const missingRequirements = [
    description.trim().length < 3
      ? "Description"
      : null,
    ...(isIssue
      ? [
          !locationMeetsMinimum
            ? workType === "FINISHING"
              ? "Location (select all four tiers)"
              : "Location (select at least the first two tiers)"
            : null,
          !finalCategory.length
            ? category === "Other"
              ? "Work Trade (specify the trade)"
              : "Work Trade"
            : null,
          !rootCauseReady ? "Root cause (specify the cause)" : null,
          !accountableDepartmentReady
            ? "Accountable department (specify the department)"
            : null,
        ]
      : []),
  ].filter((requirement): requirement is string => requirement !== null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setError(
        "You're offline. This entry hasn't been saved — reconnect and submit again.",
      );
      return;
    }

    const picked =
      assignedPicId === DEFER_PIC ? undefined : assignedPicId || undefined;

    startTransition(async () => {
      try {
        const result = await logFinding({
          inspectionId,
          type,
          description,
          category: finalCategory || undefined,
          locationNodeId: isProposingLocation
            ? undefined
            : (locationNodeId ?? undefined),
          proposedLocation: isProposingLocation
            ? {
                tier1Name: proposedLocation.tier1Name || undefined,
                tier2Name: proposedLocation.tier2Name || undefined,
                tier3Name: proposedLocation.tier3Name || undefined,
                tier4Name: proposedLocation.tier4Name || undefined,
              }
            : undefined,
          locationDetail: locationDetail || undefined,
          photoUrls: photos,
          severity: isIssue ? severity : undefined,
          rootCause: isIssue ? rootCause : undefined,
          rootCauseOther:
            isIssue && rootCause === "OTHER" ? rootCauseOther : undefined,
          accountableDepartment: isIssue ? accountableDepartment : undefined,
          accountableDepartmentOther:
            isIssue && accountableDepartment === "OTHER"
              ? accountableDepartmentOther
              : undefined,
          assignedPicId: isIssue ? picked : undefined,
          dueDate: isIssue && dueDate ? new Date(dueDate) : undefined,
        });

        setLastLogged(
          result.issue
            ? `Issue ${result.issue.number} logged.`
            : "Observation logged.",
        );
        setType("ISSUE");
        setDescription("");
        setCategory("");
        setCustomTrade("");
        setLocationNodeId(null);
        setLocationTier(null);
        setIsProposingLocation(false);
        setProposedLocation({
          tier1Name: "",
          tier2Name: "",
          tier3Name: "",
          tier4Name: "",
        });
        setLocationDetail("");
        setPhotos([]);
        setSeverity("MAJOR");
        setRootCause("N_A");
        setRootCauseOther("");
        setAccountableDepartment("N_A");
        setAccountableDepartmentOther("");
        setAssignedPicId(defaultPicId);
        setDueDate(toDateInputValue(suggestedDueDate("MAJOR")));
        setDueDateTouched(false);

        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (err) {
        setLastLogged(null);
        setError(
          err instanceof Error ? err.message : "Could not log this finding.",
        );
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
          <TypeButton
            active={type === "OBSERVATION"}
            onClick={() => set(setType, "OBSERVATION")}
            label="Observation"
          />
          <TypeButton
            active={type === "ISSUE"}
            onClick={() => set(setType, "ISSUE")}
            label="Issue"
          />
        </div>
      </div>

      <CameraCapture
        projectId={projectId}
        category={
          finalCategory.trim()
            ? finalCategory.toLowerCase().replace(/\s+/g, "-")
            : "findings"
        }
        value={photos}
        onChange={(urls) => set(setPhotos, urls)}
      />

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
          onProposeLocation={(location) => {
            setIsProposingLocation(!!location);
            setProposedLocation({
              tier1Name: location?.tier1Name ?? "",
              tier2Name: location?.tier2Name ?? "",
              tier3Name: location?.tier3Name ?? "",
              tier4Name: location?.tier4Name ?? "",
            });
          }}
        />
        {isProposingLocation && (
          <p className="mt-1 text-xs text-charcoal-500 dark:text-concrete-200/60">
            This location will be saved as pending verification and will not
            change the verified hierarchy yet.
          </p>
        )}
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
          Work Trade {isIssue && <span className="text-site-red">*</span>}
        </label>
        <Select
          value={category}
          onChange={(e) => set(setCategory, e.target.value)}
        >
          <option value="" disabled>
            Select Work Trade
          </option>
          {WORK_TRADES.map((trade) => (
            <option key={trade} value={trade}>
              {trade}
            </option>
          ))}
        </Select>

        {category === "Other" && (
          <Input
            value={customTrade}
            onChange={(e) => set(setCustomTrade, e.target.value)}
            placeholder="Specify Work Trade (e.g. Scaffolding)"
            className="mt-2"
          />
        )}
      </div>

      {isIssue && (
        <div className="space-y-3 rounded-md bg-site-orange/5 p-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
              Severity
            </label>
            <Select
              value={severity}
              onChange={(e) =>
                handleSeverityChange(e.target.value as typeof severity)
              }
            >
              <option value="CRITICAL">Critical</option>
              <option value="MAJOR">Major</option>
              <option value="MINOR">Minor</option>
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
              Assigned PIC
            </label>
            <Select
              value={assignedPicId}
              onChange={(e) => set(setAssignedPicId, e.target.value)}
            >
              {picOptions.map((pic) => (
                <option key={pic.id} value={pic.id}>
                  {pic.trade ? `${pic.name} — ${pic.trade}` : pic.name}
                </option>
              ))}
              <option value={DEFER_PIC}>Assign later</option>
            </Select>
            {picOptions.length === 0 && (
              <p className="mt-1 text-xs text-charcoal-500 dark:text-concrete-200/60">
                No PIC on this project yet — this issue will need triage later.
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
              Root cause {<span className="text-site-red">*</span>}
            </label>
            <Select
              value={rootCause}
              onChange={(e) => {
                set(setRootCause, e.target.value as any);
                if (e.target.value !== "OTHER") {
                  set(setRootCauseOther, "");
                }
              }}
            >
              <option value="SUPERVISION_OF_ENGINEER">
                Supervision of Engineer
              </option>
              <option value="WORKMANSHIP">Workmanship</option>
              <option value="WORK_SEQUENCE_BREAK">Work Sequence Break</option>
              <option value="DESIGN_ISSUE">Design Issue</option>
              <option value="MATERIAL_ISSUE">Material Issue</option>
              <option value="MODIFICATION">Modification</option>
              <option value="FORCE_MAJEURE">Force Majeure</option>
              <option value="OTHER">Other</option>
              <option value="N_A">N/A</option>
            </Select>
            {rootCause === "OTHER" && (
              <Input
                value={rootCauseOther}
                onChange={(e) => set(setRootCauseOther, e.target.value)}
                placeholder="Specify root cause"
                className="mt-2"
              />
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
              Accountable department {<span className="text-site-red">*</span>}
            </label>
            <Select
              value={accountableDepartment}
              onChange={(e) => {
                set(setAccountableDepartment, e.target.value as any);
                if (e.target.value !== "OTHER") {
                  set(setAccountableDepartmentOther, "");
                }
              }}
            >
              <option value="CONSTRUCTION">Construction</option>
              <option value="MEP">MEP</option>
              <option value="CONTRACT_MANAGEMENT">Contract Management</option>
              <option value="SUPPLY_CHAIN_MANAGEMENT">
                Supply Chain Management
              </option>
              <option value="DESIGN_EXECUTION">Design Execution</option>
              <option value="CUSTOMER_EXPERIENCE">Customer Experience</option>
              <option value="OTHER">Other</option>
              <option value="N_A">N/A</option>
            </Select>
            {accountableDepartment === "OTHER" && (
              <Input
                value={accountableDepartmentOther}
                onChange={(e) =>
                  set(setAccountableDepartmentOther, e.target.value)
                }
                placeholder="Specify accountable department"
                className="mt-2"
              />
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
                      set(
                        setDueDate,
                        toDateInputValue(suggestedDueDate(severity)),
                      );
                    }}
                    className="underline"
                  >
                    Use SLA suggestion
                  </button>
                </>
              ) : (
                `Suggested ${severity.charAt(0) + severity.slice(1).toLowerCase()} = ${SLA_DAYS[severity]} day${SLA_DAYS[severity] === 1 ? "" : "s"}. Edit if needed.`
              )}
            </p>
          </div>
        </div>
      )}

      {error && <p className="text-sm text-site-red">{error}</p>}
      {lastLogged && !error && (
        <p className="text-sm text-site-green">{lastLogged}</p>
      )}

      {missingRequirements.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-sm border border-site-orange/30 bg-site-orange/5 p-3 text-sm"
        >
          <p className="font-medium">
            Complete these fields to log this {isIssue ? "issue" : "observation"}:
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {missingRequirements.map((requirement) => (
              <li key={requirement}>{requirement}</li>
            ))}
          </ul>
        </div>
      )}

      <Button type="submit" disabled={isPending || !canSubmit}>
        {isPending ? "Logging…" : isIssue ? "Log issue" : "Log observation"}
      </Button>
    </form>
  );
}

function TypeButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  const isIssue = label === "Issue";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={
        isIssue
          ? active
            ? "rounded-sm bg-site-orange/15 px-2.5 py-1 text-xs font-medium text-site-orange ring-1 ring-site-orange/25"
            : "rounded-sm bg-site-orange/5 px-2.5 py-1 text-xs font-medium text-site-orange/80 hover:bg-site-orange/10"
          : active
            ? "rounded-sm bg-blue-500/10 px-2.5 py-1 text-xs font-medium text-blue-700 ring-1 ring-blue-500/20 dark:text-blue-300"
            : "rounded-sm bg-blue-500/5 px-2.5 py-1 text-xs font-medium text-blue-700/70 hover:bg-blue-500/10 dark:text-blue-300/70"
      }
    >
      {label}
    </button>
  );
}
