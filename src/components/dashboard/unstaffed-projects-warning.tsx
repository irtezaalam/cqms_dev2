import Link from "next/link";
import { AlertTriangle } from "lucide-react";

export interface UnstaffedProject {
  id: string;
  name: string;
  code: string;
  hasQc: boolean;
  hasPic: boolean;
}

/**
 * A project with no QC assigned never gets inspected; one with no PIC
 * never gets corrective actions worked. Neither shows up as an error
 * anywhere else — the project just looks quiet rather than broken. This
 * is the one place that actually says so.
 */
export function UnstaffedProjectsWarning({ projects }: { projects: UnstaffedProject[] }) {
  if (projects.length === 0) return null;

  return (
    <div className="rounded-md border border-site-amber/40 bg-site-amber/10 p-4">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-site-amber" />
        <div className="space-y-2">
          <p className="text-sm font-medium">
            {projects.length} project{projects.length === 1 ? "" : "s"} missing required staffing
          </p>
          <ul className="space-y-1">
            {projects.map((p) => (
              <li key={p.id} className="text-sm">
                <Link href={`/projects/${p.id}`} className="font-medium underline">
                  {p.name}
                </Link>
                <span className="text-charcoal-600 dark:text-concrete-200/70">
                  {" — missing "}
                  {[!p.hasQc && "QC", !p.hasPic && "PIC"].filter(Boolean).join(" and ")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
