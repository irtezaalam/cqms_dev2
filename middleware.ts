import NextAuth from "next-auth";
import { authConfig } from "@/auth/auth.config";

/**
 * Route-level gate: redirects unauthenticated users to /login.
 *
 * This is a UX convenience, NOT the security boundary — per AGENTS.md
 * ("Backend must enforce all permissions... do NOT rely on frontend role
 * checks only"), the actual role checks live in src/lib/permissions.ts and
 * are called from every server action regardless of what this middleware
 * does. Fine-grained role-to-route mapping (e.g. blocking a PIC from
 * /dashboard/management in the UI) is handled by each page reading the
 * session server-side and redirecting — see src/app/dashboard/page.tsx.
 */
export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
