import Link from "next/link";
import { cn } from "@/lib/utils";
import type { IssueStatus } from "@prisma/client";

const FILTERS: Array<{ label: string; value: IssueStatus | "ALL" }> = [
  { label: "All", value: "ALL" },
  { label: "Open", value: "OPEN" },
  { label: "In progress", value: "IN_PROGRESS" },
  { label: "Pending verification", value: "PENDING_VERIFICATION" },
  { label: "Exception requested", value: "EXCEPTION_REQUESTED" },
  { label: "Closed", value: "CLOSED" },
];

/**
 * Plain links (not a <select> with an onChange handler) so this stays a
 * Server Component with zero client JS for something this simple.
 * Path-parameterized so the same component works on /issues and
 * /dashboard/pic — see SeverityFilter for the matching pattern.
 */
export function IssueStatusFilter({
  current,
  basePath,
  extraParams,
}: {
  current?: string;
  basePath: string;
  extraParams?: Record<string, string | undefined>;
}) {
  function hrefFor(value: IssueStatus | "ALL") {
    const params = new URLSearchParams();
    for (const [key, val] of Object.entries(extraParams ?? {})) {
      if (val) params.set(key, val);
    }
    if (value !== "ALL") params.set("status", value);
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
