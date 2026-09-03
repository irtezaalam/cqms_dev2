import { Badge } from "@/components/ui/badge";
import type { IssueStatus } from "@prisma/client";

const TONE: Record<IssueStatus, "neutral" | "orange" | "amber" | "blue" | "green" | "red"> = {
  OPEN: "orange",
  IN_PROGRESS: "blue",
  PENDING_VERIFICATION: "amber",
  EXCEPTION_REQUESTED: "amber",
  EXCEPTION_APPROVED: "blue",
  EXCEPTION_REJECTED: "red",
  CLOSED: "green",
  REOPENED: "red",
};

const LABEL: Record<IssueStatus, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  PENDING_VERIFICATION: "Pending verification",
  EXCEPTION_REQUESTED: "Exception requested",
  EXCEPTION_APPROVED: "Exception approved",
  EXCEPTION_REJECTED: "Exception rejected",
  CLOSED: "Closed",
  REOPENED: "Reopened",
};

export function IssueStatusBadge({ status }: { status: IssueStatus }) {
  return <Badge tone={TONE[status]}>{LABEL[status]}</Badge>;
}
