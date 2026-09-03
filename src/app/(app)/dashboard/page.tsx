import { redirect } from "next/navigation";
import { auth } from "@/auth/auth";

/** Routes each role to the dashboard variant AGENTS.md defines for them. */
export default async function DashboardRouterPage() {
  const session = await auth();
  const role = session?.user.role;

  if (role === "QC") redirect("/dashboard/qc");
  if (role === "PIC") redirect("/dashboard/pic");
  // PROJECT_MANAGER and ADMIN both land on the management dashboard.
  redirect("/dashboard/management");
}
