import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * Every list page (issues, users, eventually inspections/projects) was
 * doing an unbounded findMany — fine in a demo, a real problem once a
 * project accumulates hundreds of issues. This is a minimal page-number
 * pagination control; preserves any other params (like ?status=) already
 * on the URL.
 */
export function Pagination({
  page,
  totalPages,
  basePath,
  extraParams,
}: {
  page: number;
  totalPages: number;
  basePath: string;
  extraParams?: Record<string, string | undefined>;
}) {
  if (totalPages <= 1) return null;

  function hrefFor(targetPage: number) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(extraParams ?? {})) {
      if (value) params.set(key, value);
    }
    if (targetPage > 1) params.set("page", String(targetPage));
    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
  }

  return (
    <div className="flex items-center justify-between pt-2">
      {page <= 1 ? (
        <Button size="sm" variant="outline" disabled>
          Previous
        </Button>
      ) : (
        <Link href={hrefFor(page - 1)}>
          <Button size="sm" variant="outline">
            Previous
          </Button>
        </Link>
      )}
      <span className="text-sm text-charcoal-500 dark:text-concrete-200/60">
        Page {page} of {totalPages}
      </span>
      {page >= totalPages ? (
        <Button size="sm" variant="outline" disabled>
          Next
        </Button>
      ) : (
        <Link href={hrefFor(page + 1)}>
          <Button size="sm" variant="outline">
            Next
          </Button>
        </Link>
      )}
    </div>
  );
}
