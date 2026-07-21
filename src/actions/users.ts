"use server";
import { parseInput } from "@/lib/parse-input";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { createUserSchema, type CreateUserInput } from "@/lib/validations/user";

const SALT_ROUNDS = 12;

/** Admin-only: CQMS has no self-serve signup, so an Admin provisions every account. */
export async function createUser(input: CreateUserInput) {
  const data = parseInput(createUserSchema, input);
  const currentUser = await requireUser();
  if (currentUser.role !== "ADMIN") {
    throw new Error("Only an Admin can create user accounts.");
  }

  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) {
    throw new Error(`A user with email ${data.email} already exists.`);
  }

  const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      role: data.role,
      passwordHash,
    },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
  });

  revalidatePath("/admin/users");
  return user;
}
