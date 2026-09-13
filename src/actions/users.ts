"use server";

import { parseInput } from "@/lib/parse-input";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import {
  createUserAndAddToProjectSchema,
  createUserSchema,
  type CreateUserAndAddToProjectInput,
  type CreateUserInput,
} from "@/lib/validations/user";
import crypto from "crypto";
import { revalidatePath } from "next/cache";

const SETUP_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

function createSetupToken() {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  return {
    token,
    tokenHash,
    expiresAt: new Date(Date.now() + SETUP_TOKEN_TTL_MS),
  };
}

function getSetupUrl(token: string) {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? "";
  return `${baseUrl}/login/set-password?token=${encodeURIComponent(token)}`;
}

/** Admin-only: CQMS has no self-serve signup, so an Admin provisions every account. */
export async function createUser(input: CreateUserInput) {
  const data = parseInput(createUserSchema, input);
  const currentUser = await requireUser();
  if (currentUser.role !== "ADMIN") {
    throw new Error("Only an Admin can create user accounts.");
  }

  const existing = await prisma.user.findUnique({
    where: { email: data.email },
  });
  if (existing) {
    throw new Error(`A user with email ${data.email} already exists.`);
  }

  const setupToken = createSetupToken();

  const user = await prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      role: data.role,
      isActive: false,
      setupTokens: {
        create: {
          tokenHash: setupToken.tokenHash,
          expiresAt: setupToken.expiresAt,
        },
      },
    },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
  });

  revalidatePath("/admin/users");
  return { user, setupUrl: getSetupUrl(setupToken.token) };
}

/**
 * Fix: "creating a user" and "staffing a project" used to be two fully
 * disconnected flows — an admin adding a brand-new person to a project
 * had to first go create the account on a totally separate page, then
 * come back and separately add them by email. This does both in one
 * transaction, so there's no partial-failure state where the account
 * exists but was never actually added (or the reverse).
 */
export async function createUserAndAddToProject(
  input: CreateUserAndAddToProjectInput,
) {
  const data = parseInput(createUserAndAddToProjectSchema, input);
  const currentUser = await requireUser();
  if (currentUser.role !== "ADMIN") {
    throw new Error("Only an Admin can create user accounts.");
  }

  const existing = await prisma.user.findUnique({
    where: { email: data.email },
  });
  if (existing) {
    throw new Error(
      `A user with email ${data.email} already exists — add them from the picker above instead.`,
    );
  }

  const setupToken = createSetupToken();

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: data.name,
        email: data.email,
        role: data.role,
        isActive: false,
        setupTokens: {
          create: {
            tokenHash: setupToken.tokenHash,
            expiresAt: setupToken.expiresAt,
          },
        },
      },
      select: { id: true, name: true, email: true, role: true },
    });

    const membership = await tx.projectMember.create({
      data: {
        projectId: data.projectId,
        userId: user.id,
        role: data.role,
        trade: data.trade,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: currentUser.id,
        action: "user.created_and_staffed",
        entityType: "User",
        entityId: user.id,
        metadata: { projectId: data.projectId, role: data.role },
      },
    });

    return { user, membership };
  });

  revalidatePath("/admin/users");
  revalidatePath(`/projects/${data.projectId}`);
  return { ...result, setupUrl: getSetupUrl(setupToken.token) };
}
