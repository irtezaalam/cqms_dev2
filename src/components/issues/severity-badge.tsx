import { Badge } from "@/components/ui/badge";
import type { IssueSeverity } from "@prisma/client";

const TONE: Record<IssueSeverity, "red" | "amber" | "blue"> = {
  CRITICAL: "red",
  MAJOR: "amber",
  MINOR: "blue",
};

/** severity is null for an issue logged in the field without it yet — see triageIssue(). */
export function SeverityBadge({ severity }: { severity: IssueSeverity | null }) {
  if (!severity) return <Badge tone="orange">Needs triage</Badge>;
  return <Badge tone={TONE[severity]}>{severity}</Badge>;
}
