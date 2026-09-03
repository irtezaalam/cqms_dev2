import { redirect } from "next/navigation";
import { auth } from "@/auth/auth";
import { ProjectForm } from "@/components/projects/project-form";

export default async function NewProjectPage() {
  const session = await auth();
  if (session?.user.role !== "ADMIN") redirect("/projects");

  return (
    <div className="max-w-lg space-y-6">
      <h1 className="font-display text-3xl font-bold tracking-wide">New project</h1>
      <ProjectForm />
    </div>
  );
}
