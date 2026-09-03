import Link from "next/link";
import { cn } from "@/lib/utils";
import type { IssueSeverity } from "@prisma/client";

const FILTERS: Array<{ label: string; value: IssueSeverity | "ALL" }> = [
  { label: "All", value: "ALL" },
  { label: "Critical", value: "CRITICAL" },
  { label: "Major", value: "MAJOR" },
  { label: "Minor", value: "MINOR" },
];

/**
 * Fix 7: a PIC handling issues across multiple trades had one flat list
 * with no way to isolate "just the Critical ones" or narrow by severity.
 * Path-parameterized (unlike the earlier IssueStatusFilter, which was
 * hardcoded to /issues) so this works on both the global /issues page and
 * the PIC dashboard. Preserves other query params already on the URL.
 */
export function SeverityFilter({
  current,
  basePath,
  extraParams,
}: {
  current?: string;
  basePath: string;
  extraParams?: Record<string, string | undefined>;
}) {
  function hrefFor(value: IssueSeverity | "ALL") {
    const params = new URLSearchParams();
    for (const [key, val] of Object.entries(extraParams ?? {})) {
      if (val) params.set(key, val);
    }
    if (value !== "ALL") params.set("severity", value);
    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {FILTERS.map((f) => {
        const isActive = (f.value === "ALL" && !current) || f.value === current;
        return (
          <Link
            key={f.value}
            href={hrefFor(f.value)}
            className={cn(
              "rounded-sm px-2.5 py-1 text-xs font-medium",
              isActive
                ? "bg-charcoal-900 text-white dark:bg-white dark:text-charcoal-900"
                : "bg-charcoal-900/5 text-charcoal-700 hover:bg-charcoal-900/10 dark:bg-white/5 dark:text-concrete-200/80 dark:hover:bg-white/10"
            )}
          >
            {f.label}
          </Link>
        );
      })}
    </div>
  );
}
