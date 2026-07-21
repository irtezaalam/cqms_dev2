import { redirect } from "next/navigation";
import { auth } from "@/auth/auth";
import { listAuditLogs } from "@/lib/queries";
import { redirectIfPageOutOfRange } from "@/lib/pagination";
import { Pagination } from "@/components/ui/pagination";
import { Card, CardBody } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";

const ACTION_LABEL: Record<string, string> = {
  "issue.created": "Issue created",
  "issue.closed": "Issue closed",
  "finding.edited": "Finding edited",
  "project.archived": "Project archived",
  "project.unarchived": "Project unarchived",
};

/**
 * AGENTS.md lists audit_logs as a required table specifically for
 * defensibility ("Audit trails and reporting" is in the project overview
 * itself), and timeline immutability is called out as "VERY IMPORTANT."
 * The table existed and several actions wrote to it, but there was no
 * page anywhere that read from it — an Admin asked "can you show who did
 * what and when" had no way to answer that without a SQL client. This is
 * that page. Deliberately Admin-only, not shared with PROJECT_MANAGER:
 * this reads as system-level accountability ("Full system control"
 * territory) rather than the project-monitoring PM's role already covers.
 */
export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const session = await auth();
  if (session?.user.role !== "ADMIN") redirect("/dashboard");

  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number.parseInt(pageParam ?? "1", 10) || 1);
  const { logs, totalCount, pageSize } = await listAuditLogs({ page });
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  redirectIfPageOutOfRange(page, totalPages, "/admin/audit-log");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-wide">Audit log</h1>
        <p className="text-sm text-charcoal-600 dark:text-concrete-200/70">
          {totalCount} recorded event{totalCount === 1 ? "" : "s"}, newest first.
        </p>
      </div>

      <Card>
        <CardBody className="space-y-0 divide-y divide-charcoal-900/5 dark:divide-white/5">
          {logs.length === 0 && (
            <p className="py-4 text-sm text-charcoal-500 dark:text-concrete-200/60">No events recorded yet.</p>
          )}
          {logs.map((log) => (
            <div key={log.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div>
                <p className="text-sm font-medium">{ACTION_LABEL[log.action] ?? log.action}</p>
                <p className="text-xs text-charcoal-500 dark:text-concrete-200/60">
                  {log.entityType} · {log.entityId}
                </p>
                {log.metadata !== null && typeof log.metadata === "object" && (
                  <p className="mt-0.5 text-xs text-charcoal-500 dark:text-concrete-200/60">
                    {Object.entries(log.metadata as Record<string, unknown>)
                      .filter(([, v]) => v !== null && v !== undefined && v !== "")
                      .map(([k, v]) => `${k}: ${String(v)}`)
                      .join(" · ")}
                  </p>
                )}
              </div>
              <div className="flex-shrink-0 text-right">
                <p className="text-xs font-medium">{log.actor.name}</p>
                <p className="text-xs text-charcoal-500 dark:text-concrete-200/60">{formatDateTime(log.createdAt)}</p>
              </div>
            </div>
          ))}
        </CardBody>
      </Card>

      <Pagination page={page} totalPages={totalPages} basePath="/admin/audit-log" />
    </div>
  );
}
