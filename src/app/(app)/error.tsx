"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * Error boundaries must be Client Components in Next.js. This catches
 * anything thrown in a Server Component render under (app) that isn't
 * already handled by requireProjectAccess's notFound() path — e.g. a
 * PermissionError bubbling up from a page that called an assert function
 * directly instead of going through a server action's own try/catch.
 */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
      <h1 className="font-display text-2xl font-bold tracking-wide">Something went wrong</h1>
      <p className="max-w-sm text-sm text-charcoal-600 dark:text-concrete-200/70">
        {error.message || "An unexpected error occurred."}
      </p>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => reset()}>
          Try again
        </Button>
        <Link href="/dashboard">
          <Button variant="outline" size="sm">
            Back to dashboard
          </Button>
        </Link>
      </div>
    </div>
  );
}
