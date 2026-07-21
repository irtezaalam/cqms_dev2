import Link from "next/link";
import { auth } from "@/auth/auth";
import { getUserProjects, getUserProjectsIncludingArchived } from "@/lib/queries";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Header } from "@/components/layout/header";

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ archived?: string }>;
}) {
  const session = await auth();
  if (!session?.user) return null;

  const { archived } = await searchParams;
  const showArchived = archived === "true";

  // Fix: an archived project (see archiveProject() in src/actions/projects.ts)
  // previously became permanently invisible in the UI — getUserProjects()
  // always filters isArchived: false. This toggle is the way back to see them.
  const projects = showArchived
    ? await getUserProjectsIncludingArchived(session.user.id, session.user.role)
    : await getUserProjects(session.user.id, session.user.role);

  return (
    <div className="space-y-6">
      <Header title="Projects" />
      <div className="flex items-center justify-between">
        <h1 className="hidden font-display text-3xl font-bold tracking-wide md:block">Projects</h1>
        <div className="flex items-center gap-2">
          <Link
            href={showArchived ? "/projects" : "/projects?archived=true"}
            className="text-xs text-charcoal-500 underline dark:text-concrete-200/60"
          >
            {showArchived ? "Hide archived" : "Show archived"}
          </Link>
          {session.user.role === "ADMIN" && (
            <Link href="/projects/new">
              <Button size="sm">New project</Button>
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((project) => (
          <Link key={project.id} href={`/projects/${project.id}`}>
            <Card className="p-4 transition-shadow hover:shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <p className="id-plate inline-block border-charcoal-900/20 bg-charcoal-900/[0.03] text-charcoal-800 dark:border-white/20 dark:bg-white/5 dark:text-concrete-100">
                  {project.code}
                </p>
                {project.isArchived && <Badge>Archived</Badge>}
              </div>
              <p className="mt-2 font-medium">{project.name}</p>
              {project.description && (
                <p className="mt-1 text-sm text-charcoal-600 dark:text-concrete-200/70">{project.description}</p>
              )}
            </Card>
          </Link>
        ))}
        {projects.length === 0 && (
          <Card>
            <CardBody>
              <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">
                {showArchived ? "No archived projects." : "You're not assigned to any projects yet."}
              </p>
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}
