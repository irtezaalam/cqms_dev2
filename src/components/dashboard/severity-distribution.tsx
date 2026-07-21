import Link from "next/link";
import { Card, CardHeader, CardBody } from "@/components/ui/card";

const COLORS = {
  CRITICAL: "bg-site-red",
  MAJOR: "bg-site-amber",
  MINOR: "bg-site-blue",
} as const;

/** linkBasePath is optional so existing callers keep working; when provided, each legend item links to that path filtered by severity. */
export function SeverityDistribution({
  counts,
  linkBasePath,
}: {
  counts: { CRITICAL: number; MAJOR: number; MINOR: number };
  linkBasePath?: string;
}) {
  const total = counts.CRITICAL + counts.MAJOR + counts.MINOR || 1;

  return (
    <Card>
      <CardHeader>
        <h3 className="font-medium">Severity distribution</h3>
      </CardHeader>
      <CardBody className="space-y-3">
        <div className="flex h-2.5 overflow-hidden rounded-full bg-charcoal-900/5 dark:bg-white/5">
          {(["CRITICAL", "MAJOR", "MINOR"] as const).map((key) => (
            <div
              key={key}
              className={COLORS[key]}
              style={{ width: `${(counts[key] / total) * 100}%` }}
            />
          ))}
        </div>
        <div className="flex justify-between text-xs text-charcoal-600 dark:text-concrete-200/70">
          {(["CRITICAL", "MAJOR", "MINOR"] as const).map((key) => {
            const label = (
              <span className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${COLORS[key]}`} />
                {key} ({counts[key]})
              </span>
            );
            return linkBasePath ? (
              <Link key={key} href={`${linkBasePath}?severity=${key}`} className="hover:underline">
                {label}
              </Link>
            ) : (
              <span key={key}>{label}</span>
            );
          })}
        </div>
      </CardBody>
    </Card>
  );
}
