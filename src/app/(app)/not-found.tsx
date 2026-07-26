import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * Rendered whenever notFound() is called anywhere under src/app/(app)/**
 * — including from requireProjectAccess() when someone isn't a member of
 * the project they tried to view. Deliberately doesn't say "you don't
 * have access" vs "this doesn't exist" — see the comment on
 * requireProjectAccess in src/lib/session.ts for why that distinction is
 * intentionally not surfaced.
 */
export default function AppNotFound() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
      <p className="font-display text-5xl font-bold tracking-wide text-charcoal-300 dark:text-concrete-200/20">
        404
      </p>
      <h1 className="font-display text-2xl font-bold tracking-wide">Not found</h1>
      <p className="max-w-sm text-sm text-charcoal-600 dark:text-concrete-200/70">
        This page doesn&apos;t exist, or you don&apos;t have access to it.
      </p>
      <Link href="/dashboard">
        <Button variant="outline" size="sm">
          Back to dashboard
        </Button>
      </Link>
    </div>
  );
}
