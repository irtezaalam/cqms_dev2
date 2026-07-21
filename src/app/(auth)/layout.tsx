import { redirect } from "next/navigation";
import { auth } from "@/auth/auth";

/**
 * Mirror of src/app/(app)/layout.tsx: that one sends unauthenticated users
 * to /login; this one sends already-authenticated users away from /login.
 * Without this, a signed-in user who navigates back to /login (browser
 * back button, bookmark, etc.) just sees the form again instead of being
 * routed to where they actually are.
 */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return <>{children}</>;
}
