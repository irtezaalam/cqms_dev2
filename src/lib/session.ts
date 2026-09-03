import type { Role } from "@prisma/client";
import { notFound } from "next/navigation";
import { auth } from "@/auth/auth";
import { prisma } from "@/lib/prisma";

export class UnauthenticatedError extends Error {
  constructor() {
    super("You must be signed in to do that.");
    this.name = "UnauthenticatedError";
  }
}

export class NotAProjectMemberError extends Error {
  constructor() {
    super("You are not a member of this project.");
    this.name = "NotAProjectMemberError";
  }
}

/** Throws if there is no authenticated session. Returns the session user. */
export async function requireUser() {
  const session = await auth();
  if (!session?.user) throw new UnauthenticatedError();
  return session.user;
}

/**
 * Resolves the EFFECTIVE role for a user on a specific project.
 *
 * Permissions in src/lib/permissions.ts are defined per project role
 * (ProjectMember.role) because the same person can be QC on one project and
 * PM on another. A global ADMIN always resolves to ADMIN regardless of
 * project membership, matching "Admin: Full system control".
 */
export async function getProjectRole(
  userId: string,
  globalRole: Role,
  projectId: string
): Promise<Role> {
  if (globalRole === "ADMIN") return "ADMIN";

  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    select: { role: true },
  });

  if (!membership) throw new NotAProjectMemberError();
  return membership.role;
}

/** Convenience: require auth + resolve project role in one call. */
export async function requireProjectRole(projectId: string) {
  const user = await requireUser();
  const role = await getProjectRole(user.id, user.role, projectId);
  return { user, role };
}

/**
 * Page-level read guard for anything scoped to a single project (project
 * detail, inspections, inspection detail, issue-creation forms, etc).
 *
 * This is the fix for a real gap: server actions in src/actions/* already
 * enforce membership for every *mutation* via requireProjectRole(), but
 * several read-only pages were fetching by raw projectId with no
 * membership check at all — meaning any authenticated user who knew or
 * guessed another project's ID could view its members, inspections, and
 * issue data. Every page under src/app/(app)/projects/[projectId]/** must
 * call this before reading or rendering anything project-scoped.
 *
 * Resolves to notFound() rather than a distinct "403 forbidden" page on
 * purpose: telling a non-member "you don't have access to project X" still
 * confirms project X exists. A 404 reveals nothing either way.
 */
export async function requireProjectAccess(projectId: string) {
  const user = await requireUser();
  try {
    const role = await getProjectRole(user.id, user.role, projectId);
    return { user, role };
  } catch (err) {
    if (err instanceof NotAProjectMemberError) {
      notFound();
    }
    throw err;
  }
}
