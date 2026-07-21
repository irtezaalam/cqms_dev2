"use client";

import { useState } from "react";
import { LayoutGrid, List } from "lucide-react";
import { cn } from "@/lib/utils";
import { IssueCard, type IssueCardData } from "@/components/issues/issue-card";
import { IssueTable } from "@/components/issues/issue-table";

/** "Table + Card view toggle for issues" (AGENTS.md UI/UX rules). Defaults to cards on mobile-sized viewports via CSS, but the toggle always wins once touched. */
export function IssueViewToggle({ issues }: { issues: IssueCardData[] }) {
  const [view, setView] = useState<"card" | "table">("card");

  return (
    <div>
      <div className="mb-3 flex justify-end gap-1">
        <ToggleButton active={view === "card"} onClick={() => setView("card")} label="Card view">
          <LayoutGrid className="h-4 w-4" />
        </ToggleButton>
        <ToggleButton active={view === "table"} onClick={() => setView("table")} label="Table view">
          <List className="h-4 w-4" />
        </ToggleButton>
      </div>

      {issues.length === 0 ? (
        <p className="rounded-md border border-dashed border-charcoal-900/15 p-8 text-center text-sm text-charcoal-600 dark:border-white/15 dark:text-concrete-200/70">
          No issues match this view yet.
        </p>
      ) : view === "card" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {issues.map((issue) => (
            <IssueCard key={issue.id} issue={issue} />
          ))}
        </div>
      ) : (
        <IssueTable issues={issues} />
      )}
    </div>
  );
}

function ToggleButton({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-md border border-charcoal-900/10 dark:border-white/10",
        active
          ? "bg-charcoal-900 text-white dark:bg-white dark:text-charcoal-900"
          : "text-charcoal-600 hover:bg-charcoal-900/5 dark:text-concrete-200/70 dark:hover:bg-white/5"
      )}
    >
      {children}
    </button>
  );
}
