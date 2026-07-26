"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";

export interface ProjectOption {
  id: string;
  name: string;
  code: string;
}

/**
 * Fix: the QC dashboard's "New inspection" button used to link straight to
 * `projects[0].id` — whichever project happened to sort first — with no
 * way to pick a different one. Harmless with a single-project QC, a real
 * problem for one on several (which the seed data now makes concrete:
 * Swapnil Das is QC on three projects, and used to get silently routed to
 * the alphabetically-first one regardless of which site he was actually
 * on). Falls back to the original one-tap link when there's only one
 * project — no picker shown unless there's actually a decision to make.
 */
export function NewInspectionButton({ projects }: { projects: ProjectOption[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState(projects[0]?.id ?? "");

  const firstProject = projects[0];

  if (!firstProject) return null;

  if (projects.length === 1) {
    return (
      <Link href={`/projects/${firstProject.id}/inspections/new`}>
        <Button size="sm">New inspection</Button>
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Select value={selected} onChange={(e) => setSelected(e.target.value)} className="h-9 w-auto">
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </Select>
      <Button size="sm" onClick={() => router.push(`/projects/${selected}/inspections/new`)}>
        New inspection
      </Button>
    </div>
  );
}