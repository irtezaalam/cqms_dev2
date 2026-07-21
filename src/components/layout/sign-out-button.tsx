"use client";

import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { cn } from "@/lib/utils";

export function SignOutButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => signOut({ callbackUrl: "/login" })}
      aria-label="Sign out"
      title="Sign out"
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-md text-charcoal-600 hover:bg-charcoal-900/5 dark:text-concrete-200/70 dark:hover:bg-white/5",
        className
      )}
    >
      <LogOut className="h-4 w-4" />
    </button>
  );
}
