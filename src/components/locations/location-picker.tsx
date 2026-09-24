"use client";

import { getLocationChildren } from "@/actions/locations";
import { Select } from "@/components/ui/select";
import { useEffect, useState, useTransition } from "react";

export interface TierLabels {
  tier1: string;
  tier2: string;
  tier3: string;
  tier4: string;
}

interface Option {
  id: string;
  name: string;
}

const OTHER_VALUE = "__other_location__";

/** The resolved ancestor chain of a node, Tier1 -> Tier4, used to pre-populate the picker with a sticky default. */
export interface LocationChain {
  tier1Id?: string;
  tier2Id?: string;
  tier3Id?: string;
  tier4Id?: string;
}

/**
 * "The first four tiers must be implemented as parent-child dropdowns.
 * Each selection should dynamically filter the available options in the
 * next tier." — this component is that: four cascading <select>s, where
 * picking Tier N fetches Tier N+1's options scoped to that specific
 * parent and clears whatever was previously selected below it (a stale
 * child selection from before the parent changed would silently point at
 * the wrong location).
 *
 * Reports the DEEPEST currently-selected tier's node id AND its tier
 * number upward via onChange. The id is what Finding/Issue.locationNodeId
 * actually stores; the tier is what the parent form needs separately, to
 * check the selection against the work-type minimum
 * (assertLocationMeetsMinimumTier() mirrors this client-side for instant
 * feedback, but the server action re-validates independently — this
 * client check is a UX convenience, not the enforcement point).
 *
 * Fetches each tier's options on demand (via the getLocationChildren
 * server action) rather than prefetching the whole project tree — see the
 * comment on that action for why this matters at scale.
 */
export function LocationPicker({
  projectId,
  tierLabels,
  initialChain,
  onChange,
  onProposeLocation,
}: {
  projectId: string;
  tierLabels: TierLabels;
  initialChain?: LocationChain;
  onChange: (deepestNodeId: string | null, deepestTier: number | null) => void;
  onProposeLocation?: (
    location: {
      tier1Name?: string;
      tier2Name?: string;
      tier3Name?: string;
      tier4Name?: string;
    } | null,
  ) => void;
}) {
  const [tier1Options, setTier1Options] = useState<Option[]>([]);
  const [tier2Options, setTier2Options] = useState<Option[]>([]);
  const [tier3Options, setTier3Options] = useState<Option[]>([]);
  const [tier4Options, setTier4Options] = useState<Option[]>([]);

  const [tier1Id, setTier1Id] = useState<string | undefined>(
    initialChain?.tier1Id,
  );
  const [tier2Id, setTier2Id] = useState<string | undefined>(
    initialChain?.tier2Id,
  );
  const [tier3Id, setTier3Id] = useState<string | undefined>(
    initialChain?.tier3Id,
  );
  const [tier4Id, setTier4Id] = useState<string | undefined>(
    initialChain?.tier4Id,
  );
  const [tier1Other, setTier1Other] = useState("");
  const [tier2Other, setTier2Other] = useState("");
  const [tier3Other, setTier3Other] = useState("");
  const [tier4Other, setTier4Other] = useState("");

  const [isPending, startTransition] = useTransition();

  // Reports the deepest selected tier (id + tier number) upward whenever
  // any selection changes — Tier4 wins if set, else Tier3, else Tier2,
  // else Tier1.
  useEffect(() => {
    if (tier4Id && tier4Id !== OTHER_VALUE) onChange(tier4Id, 4);
    else if (tier3Id && tier3Id !== OTHER_VALUE) onChange(tier3Id, 3);
    else if (tier2Id && tier2Id !== OTHER_VALUE) onChange(tier2Id, 2);
    else if (tier1Id && tier1Id !== OTHER_VALUE) onChange(tier1Id, 1);
    else onChange(null, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tier1Id, tier2Id, tier3Id, tier4Id]);

  useEffect(() => {
    const hasOther =
      tier1Id === OTHER_VALUE ||
      tier2Id === OTHER_VALUE ||
      tier3Id === OTHER_VALUE ||
      tier4Id === OTHER_VALUE;
    if (!hasOther) {
      onProposeLocation?.(null);
      return;
    }
    const optionName = (options: Option[], id: string | undefined) =>
      options.find((option) => option.id === id)?.name;
    onProposeLocation?.({
      tier1Name:
        tier1Id === OTHER_VALUE
          ? tier1Other
          : optionName(tier1Options, tier1Id),
      tier2Name:
        tier2Id === OTHER_VALUE
          ? tier2Other
          : optionName(tier2Options, tier2Id),
      tier3Name:
        tier3Id === OTHER_VALUE
          ? tier3Other
          : optionName(tier3Options, tier3Id),
      tier4Name:
        tier4Id === OTHER_VALUE
          ? tier4Other
          : optionName(tier4Options, tier4Id),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    tier1Id,
    tier2Id,
    tier3Id,
    tier4Id,
    tier1Other,
    tier2Other,
    tier3Other,
    tier4Other,
    tier1Options,
    tier2Options,
    tier3Options,
    tier4Options,
  ]);

  // Fetch Tier 1 options once on mount, and cascade through the initial
  // chain (if provided — the sticky default from the last finding logged
  // in this inspection) so all four dropdowns arrive pre-populated
  // together rather than only Tier 1 being ready on first paint.
  useEffect(() => {
    startTransition(async () => {
      const t1 = await getLocationChildren({
        projectId,
        tier: 1,
        parentId: null,
      });
      setTier1Options(t1);
      if (initialChain?.tier1Id) {
        const t2 = await getLocationChildren({
          projectId,
          tier: 2,
          parentId: initialChain.tier1Id,
        });
        setTier2Options(t2);
        if (initialChain?.tier2Id) {
          const t3 = await getLocationChildren({
            projectId,
            tier: 3,
            parentId: initialChain.tier2Id,
          });
          setTier3Options(t3);
          if (initialChain?.tier3Id) {
            const t4 = await getLocationChildren({
              projectId,
              tier: 4,
              parentId: initialChain.tier3Id,
            });
            setTier4Options(t4);
          }
        }
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  function handleTier1Change(id: string) {
    setTier1Id(id || undefined);
    setTier1Other("");
    // Changing a parent invalidates every selection below it — a Tier 2
    // choice made under the OLD Tier 1 no longer means anything once
    // Tier 1 changes, so it must be cleared, not just visually hidden.
    setTier2Id(undefined);
    setTier3Id(undefined);
    setTier4Id(undefined);
    setTier2Other("");
    setTier3Other("");
    setTier4Other("");
    setTier3Options([]);
    setTier4Options([]);
    if (!id || id === OTHER_VALUE) {
      setTier2Options([]);
      return;
    }
    startTransition(async () => {
      setTier2Options(
        await getLocationChildren({ projectId, tier: 2, parentId: id }),
      );
    });
  }

  function handleTier2Change(id: string) {
    setTier2Id(id || undefined);
    setTier2Other("");
    setTier3Id(undefined);
    setTier4Id(undefined);
    setTier3Other("");
    setTier4Other("");
    setTier4Options([]);
    if (!id || id === OTHER_VALUE) {
      setTier3Options([]);
      return;
    }
    startTransition(async () => {
      setTier3Options(
        await getLocationChildren({ projectId, tier: 3, parentId: id }),
      );
    });
  }

  function handleTier3Change(id: string) {
    setTier3Id(id || undefined);
    setTier3Other("");
    setTier4Id(undefined);
    if (!id || id === OTHER_VALUE) {
      setTier4Options([]);
      return;
    }
    startTransition(async () => {
      setTier4Options(
        await getLocationChildren({ projectId, tier: 4, parentId: id }),
      );
    });
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      <TierSelect
        label={tierLabels.tier1}
        value={tier1Id}
        options={tier1Options}
        onChange={handleTier1Change}
        disabled={isPending}
        otherValue={tier1Other}
        onOtherChange={setTier1Other}
      />
      <TierSelect
        label={tierLabels.tier2}
        value={tier2Id}
        options={tier2Options}
        onChange={handleTier2Change}
        disabled={isPending || !tier1Id}
        placeholder={tier1Id ? undefined : `Select ${tierLabels.tier1} first`}
        otherValue={tier2Other}
        onOtherChange={setTier2Other}
      />
      <TierSelect
        label={tierLabels.tier3}
        value={tier3Id}
        options={tier3Options}
        onChange={handleTier3Change}
        disabled={isPending || !tier2Id}
        placeholder={tier2Id ? undefined : `Select ${tierLabels.tier2} first`}
        otherValue={tier3Other}
        onOtherChange={setTier3Other}
      />
      <TierSelect
        label={tierLabels.tier4}
        value={tier4Id}
        options={tier4Options}
        onChange={(id) => setTier4Id(id || undefined)}
        disabled={isPending || !tier3Id}
        placeholder={tier3Id ? undefined : `Select ${tierLabels.tier3} first`}
        otherValue={tier4Other}
        onOtherChange={setTier4Other}
      />
    </div>
  );
}

function TierSelect({
  label,
  value,
  options,
  onChange,
  disabled,
  placeholder,
  otherValue,
  onOtherChange,
}: {
  label: string;
  value: string | undefined;
  options: Option[];
  onChange: (id: string) => void;
  disabled: boolean;
  placeholder?: string;
  otherValue: string;
  onOtherChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
        {label}
      </label>
      <Select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      >
        <option value="">{placeholder ?? `Select ${label}`}</option>
        {options.map((opt) => (
          <option key={opt.id} value={opt.id}>
            {opt.name}
          </option>
        ))}
        <option value={OTHER_VALUE}>Other</option>
      </Select>
      {value === OTHER_VALUE && (
        <input
          value={otherValue}
          onChange={(event) => onOtherChange(event.target.value)}
          placeholder={`Enter ${label}`}
          className="mt-1 w-full rounded-md border border-charcoal-900/15 bg-transparent px-3 py-2 text-sm dark:border-white/15"
        />
      )}
    </div>
  );
}
