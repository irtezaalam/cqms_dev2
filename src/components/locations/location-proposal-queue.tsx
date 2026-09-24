"use client";

import {
  approveLocationProposal,
  editLocationProposal,
  rejectLocationProposal,
} from "@/actions/location-proposals";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/utils";
import { useState, useTransition } from "react";

type Proposal = {
  id: string;
  project: { id: string; name: string; code: string };
  proposedBy: { name: string; email: string };
  tier1Name: string | null;
  tier2Name: string | null;
  tier3Name: string | null;
  tier4Name: string | null;
  createdAt: Date;
  _count: { findings: number; issues: number };
};

export function LocationProposalQueue({
  proposals,
}: {
  proposals: Proposal[];
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState<
    Record<string, string>
  >({});
  const [drafts, setDrafts] = useState<
    Record<
      string,
      {
        tier1Name: string;
        tier2Name: string;
        tier3Name: string;
        tier4Name: string;
      }
    >
  >(
    Object.fromEntries(
      proposals.map((proposal) => [
        proposal.id,
        {
          tier1Name: proposal.tier1Name ?? "",
          tier2Name: proposal.tier2Name ?? "",
          tier3Name: proposal.tier3Name ?? "",
          tier4Name: proposal.tier4Name ?? "",
        },
      ]),
    ),
  );

  function run(action: () => Promise<unknown>) {
    setError(null);
    startTransition(async () => {
      try {
        await action();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not update proposal.",
        );
      }
    });
  }

  if (proposals.length === 0) {
    return (
      <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">
        No pending location proposals.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {proposals.map((proposal) => {
        const label = [
          proposal.tier1Name,
          proposal.tier2Name,
          proposal.tier3Name,
          proposal.tier4Name,
        ]
          .filter(Boolean)
          .join(" → ");
        return (
          <article
            key={proposal.id}
            className="rounded-md border border-charcoal-900/10 p-4 dark:border-white/10"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-medium">{label}</p>
                <p className="text-sm text-charcoal-600 dark:text-concrete-200/70">
                  {proposal.project.code} · {proposal.project.name}
                </p>
                <p className="text-xs text-charcoal-500 dark:text-concrete-200/60">
                  Proposed by {proposal.proposedBy.name} ·{" "}
                  {formatDate(proposal.createdAt)} · Used by{" "}
                  {proposal._count.findings} finding(s) and{" "}
                  {proposal._count.issues} issue(s)
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    run(() =>
                      editLocationProposal({
                        proposalId: proposal.id,
                        ...drafts[proposal.id],
                      }),
                    )
                  }
                  disabled={isPending}
                >
                  Save edits
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    run(() =>
                      approveLocationProposal({ proposalId: proposal.id }),
                    )
                  }
                  disabled={isPending}
                >
                  Approve / use match
                </Button>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(
                ["tier1Name", "tier2Name", "tier3Name", "tier4Name"] as const
              ).map((field, index) => (
                <input
                  key={field}
                  value={drafts[proposal.id]?.[field] ?? ""}
                  onChange={(event) =>
                    setDrafts((current) => {
                      const draft = current[proposal.id] ?? {
                        tier1Name: "",
                        tier2Name: "",
                        tier3Name: "",
                        tier4Name: "",
                      };
                      return {
                        ...current,
                        [proposal.id]: {
                          ...draft,
                          [field]: event.target.value,
                        },
                      };
                    })
                  }
                  aria-label={`Tier ${index + 1} proposal name`}
                  className="rounded-md border border-charcoal-900/15 bg-transparent px-3 py-2 text-sm dark:border-white/15"
                />
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <Textarea
                value={rejectionReason[proposal.id] ?? ""}
                onChange={(event) =>
                  setRejectionReason((current) => ({
                    ...current,
                    [proposal.id]: event.target.value,
                  }))
                }
                placeholder="Reason required to reject"
                rows={2}
                className="min-w-[240px] flex-1"
              />
              <Button
                size="sm"
                variant="danger"
                onClick={() =>
                  run(() =>
                    rejectLocationProposal({
                      proposalId: proposal.id,
                      reason: rejectionReason[proposal.id] ?? "",
                    }),
                  )
                }
                disabled={
                  isPending ||
                  (rejectionReason[proposal.id] ?? "").trim().length < 3
                }
              >
                Reject
              </Button>
            </div>
          </article>
        );
      })}
      {error && <p className="text-sm text-site-red">{error}</p>}
    </div>
  );
}
