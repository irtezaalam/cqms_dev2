import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth/auth";
import { getUsersWithMemberships } from "@/lib/queries";
import { UserForm } from "@/components/admin/user-form";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";
import { redirectIfPageOutOfRange } from "@/lib/pagination";
import { formatDate } from "@/lib/utils";

/**
 * "I click into Users, expecting an org chart. I get a flat roster." —
 * previously name/email/role/join-date only, with no indication of which
 * project someone was actually staffed on. Now shows each user's project
 * memberships (with their role and trade on that project) directly below
 * their name.
 */
export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const session = await auth();
  if (session?.user.role !== "ADMIN") redirect("/dashboard");

  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number.parseInt(pageParam ?? "1", 10) || 1);
  const { users, totalCount, pageSize } = await getUsersWithMemberships({ page });
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  redirectIfPageOutOfRange(page, totalPages, "/admin/users");

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold tracking-wide">Users</h1>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardBody>
            <h2 className="mb-3 font-medium">Create account</h2>
            <UserForm />
          </CardBody>
        </Card>

        <Card>
          <CardBody className="space-y-3">
            <h2 className="mb-1 font-medium">All users ({totalCount})</h2>
            {users.map((u) => (
              <div key={u.id} className="border-b border-charcoal-900/5 py-2 last:border-0 dark:border-white/5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{u.name}</p>
                    <p className="text-xs text-charcoal-500 dark:text-concrete-200/60">
                      {u.email} · joined {formatDate(u.createdAt)}
                    </p>
                  </div>
                  <Badge>{u.role.replace("_", " ")}</Badge>
                </div>
                {u.projectMemberships.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {u.projectMemberships.map((m) => (
                      <Link
                        key={m.project.id}
                        href={`/projects/${m.project.id}`}
                        className="rounded-sm bg-charcoal-900/5 px-1.5 py-0.5 text-xs text-charcoal-600 hover:bg-charcoal-900/10 dark:bg-white/5 dark:text-concrete-200/70 dark:hover:bg-white/10"
                      >
                        {m.project.code} · {m.role.replace("_", " ")}
                        {m.trade ? ` (${m.trade})` : ""}
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-charcoal-400 dark:text-concrete-200/40">
                    Not staffed on any project
                  </p>
                )}
              </div>
            ))}
            <Pagination page={page} totalPages={totalPages} basePath="/admin/users" />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
