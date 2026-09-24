import { listPendingLocationProposals } from "@/actions/location-proposals";
import { LocationProposalQueue } from "@/components/locations/location-proposal-queue";

export default async function LocationProposalsPage() {
  const proposals = await listPendingLocationProposals();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-wide">
          Location proposals
        </h1>
        <p className="text-sm text-charcoal-600 dark:text-concrete-200/70">
          Review locations entered by QC before they become part of the verified
          project hierarchy.
        </p>
      </div>
      <LocationProposalQueue proposals={proposals} />
    </div>
  );
}
