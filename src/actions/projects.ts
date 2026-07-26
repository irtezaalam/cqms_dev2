"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { parseInput } from "@/lib/parse-input";
import {
  createProjectSchema,
  addProjectMemberSchema,
  type CreateProjectInput,
  type AddProjectMemberInput,
} from "@/lib/validations/project";

/**
 * Project creation/membership management isn't assigned to a specific
 * existing project (the project doesn't exist yet, or membership itself is
 * what's being granted), so there's no ProjectMember row to resolve a
 * project-scoped role from. "project:manage" is granted only to ADMIN in
 * src/lib/permissions.ts, so we check the user's global role directly here
 * rather than going through requireProjectRole().
 */
function assertAdmin(role: string) {
  if (role !== "ADMIN") {
    throw new Error('Only an Admin can manage projects and project membership ("Admin: Full system control").');
  }
}

export async function createProject(input: CreateProjectInput) {
  const data = parseInput(createProjectSchema, input);
  const user = await requireUser();
  assertAdmin(user.role);

  const project = await prisma.project.create({
    data: {
      name: data.name,
      code: data.code.toUpperCase(),
      description: data.description,
      // "Configured during the creation of every new project" — the
      // actual location VALUES (specific blocks, floors, ...) are added
      // afterward via the /locations management page, but the tier
      // LABELS themselves are set right here at creation time.
      locationTier1Label: data.locationTier1Label,
      locationTier2Label: data.locationTier2Label,
      locationTier3Label: data.locationTier3Label,
      locationTier4Label: data.locationTier4Label,
    },
  });

  revalidatePath("/projects");
  return project;
}

/**
 * There was no way to remove someone from a project at all — team
 * composition changes over a project's life (people leave, get
 * reassigned), and the only "fix" was re-running addProjectMember with a
 * different role, which doesn't cover removal. Deliberately doesn't block
 * removing the last QC/PIC on a project — that's exactly the situation
 * the "unstaffed project" warning (src/lib/queries.ts getUnstaffedProjects)
 * exists to surface, not something this action should prevent.
 */
export async function removeProjectMember(params: { projectId: string; userId: string }) {
  const user = await requireUser();
  assertAdmin(user.role);

  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId: params.projectId, userId: params.userId } },
  });
  if (!membership) {
    throw new Error("This user is not a member of this project.");
  }

  await prisma.projectMember.delete({
    where: { projectId_userId: { projectId: params.projectId, userId: params.userId } },
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "project.member_removed",
      entityType: "Project",
      entityId: params.projectId,
      metadata: { removedUserId: params.userId, hadRole: membership.role },
    },
  });

  revalidatePath(`/projects/${params.projectId}`);
}

export async function addProjectMember(input: AddProjectMemberInput) {
  const data = parseInput(addProjectMemberSchema, input);
  const user = await requireUser();
  assertAdmin(user.role);

  const targetUser = await prisma.user.findUnique({ where: { email: data.email } });
  if (!targetUser) {
    throw new Error(`No user found with email ${data.email}. Create the user first.`);
  }

  const membership = await prisma.projectMember.upsert({
    where: { projectId_userId: { projectId: data.projectId, userId: targetUser.id } },
    create: { projectId: data.projectId, userId: targetUser.id, role: data.role, trade: data.trade },
    update: { role: data.role, trade: data.trade },
  });

  revalidatePath(`/projects/${data.projectId}`);
  return membership;
}

/**
 * A completed project (construction wrapped, contract closed out) had no
 * way to be retired from the active list — it would sit alongside
 * currently-active projects forever, since nothing ever set
 * Project.isArchived even though every query already respects it. Kept
 * reversible (unarchiveProject below) rather than a hard delete: nothing
 * about a project's history — its inspections, issues, audit trail —
 * should become unrecoverable because someone archived it by mistake.
 */
export async function archiveProject(projectId: string) {
  const user = await requireUser();
  assertAdmin(user.role);

  const project = await prisma.project.update({
    where: { id: projectId },
    data: { isArchived: true },
  });

  await prisma.auditLog.create({
    data: { actorId: user.id, action: "project.archived", entityType: "Project", entityId: projectId },
  });

  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  return project;
}

export async function unarchiveProject(projectId: string) {
  const user = await requireUser();
  assertAdmin(user.role);

  const project = await prisma.project.update({
    where: { id: projectId },
    data: { isArchived: false },
  });

  await prisma.auditLog.create({
    data: { actorId: user.id, action: "project.unarchived", entityType: "Project", entityId: projectId },
  });

  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  return project;
}
