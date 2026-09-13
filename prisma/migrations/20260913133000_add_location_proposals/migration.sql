-- Keep QC-entered locations outside the verified hierarchy until review.
CREATE TYPE "LocationProposalStatus" AS ENUM ('PENDING_VERIFICATION', 'APPROVED', 'REJECTED', 'MERGED');

ALTER TABLE "issues" ALTER COLUMN "locationNodeId" DROP NOT NULL;
ALTER TABLE "findings" ADD COLUMN "locationProposalId" TEXT;
ALTER TABLE "issues" ADD COLUMN "locationProposalId" TEXT;

CREATE TABLE "location_proposals" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "proposedById" TEXT NOT NULL,
    "verifiedById" TEXT,
    "status" "LocationProposalStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "tier1Name" TEXT,
    "tier2Name" TEXT,
    "tier3Name" TEXT,
    "tier4Name" TEXT,
    "locationDetail" TEXT,
    "rejectionReason" TEXT,
    "approvedLocationNodeId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verifiedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "location_proposals_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "location_proposals_projectId_status_idx" ON "location_proposals"("projectId", "status");
CREATE INDEX "location_proposals_proposedById_idx" ON "location_proposals"("proposedById");
CREATE INDEX "findings_locationProposalId_idx" ON "findings"("locationProposalId");
CREATE INDEX "issues_locationProposalId_idx" ON "issues"("locationProposalId");

ALTER TABLE "location_proposals"
ADD CONSTRAINT "location_proposals_projectId_fkey"
FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "location_proposals"
ADD CONSTRAINT "location_proposals_proposedById_fkey"
FOREIGN KEY ("proposedById") REFERENCES "users"("id") ON UPDATE CASCADE;

ALTER TABLE "location_proposals"
ADD CONSTRAINT "location_proposals_verifiedById_fkey"
FOREIGN KEY ("verifiedById") REFERENCES "users"("id") ON UPDATE CASCADE;

ALTER TABLE "location_proposals"
ADD CONSTRAINT "location_proposals_approvedLocationNodeId_fkey"
FOREIGN KEY ("approvedLocationNodeId") REFERENCES "location_nodes"("id") ON UPDATE CASCADE;

ALTER TABLE "findings"
ADD CONSTRAINT "findings_locationProposalId_fkey"
FOREIGN KEY ("locationProposalId") REFERENCES "location_proposals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "issues"
ADD CONSTRAINT "issues_locationProposalId_fkey"
FOREIGN KEY ("locationProposalId") REFERENCES "location_proposals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
