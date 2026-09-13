"use server";

import {
  sendAccountRequestAdminNotification,
  sendPasswordResetEmail,
} from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { validatePassword } from "@/lib/validations/password";
import bcrypt from "bcryptjs";
import crypto from "crypto";

/**
 * Action: Request New Account (Mails Admin)
 */
export async function requestAccountAction(formData: FormData) {
  const name = formData.get("name") as string;
  const email = formData.get("email") as string;
  const reason = formData.get("reason") as string;

  if (!name || !email) {
    return { error: "Name and email are required." };
  }

  try {
    await sendAccountRequestAdminNotification({ name, email, reason });
    return { success: true };
  } catch {
    return { error: "Failed to submit request. Please try again later." };
  }
}

/**
 * Action: Initiate Forgot Password
 */
export async function forgotPasswordAction(formData: FormData) {
  const email = formData.get("email") as string;

  if (!email) {
    return { error: "Email address is required." };
  }

  const user = await prisma.user.findUnique({
    where: { email },
  });

  // For security, do not disclose if email exists or not
  if (!user || !user.isActive) {
    return { success: true };
  }

  // Generate a random token with 1-hour expiration
  const token = crypto.randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 3600 * 1000);

  // Store token in database
  await prisma.passwordResetToken.create({
    data: {
      email,
      token,
      expires,
    },
  });

  // Send reset email
  await sendPasswordResetEmail(email, token);

  return { success: true };
}

/**
 * Action: Execute Password Reset
 */
export async function resetPasswordAction(formData: FormData) {
  const token = formData.get("token") as string;
  const newPassword = formData.get("password") as string;

  if (!token || !newPassword) {
    return {
      error: "Missing token or password.",
    };
  }

  // Validate password strength on the server
  // Client validation improves UX, but server validation protects the API
  const passwordValidation = validatePassword(newPassword);

  if (!passwordValidation) {
    return {
      error: passwordValidation,
    };
  }

  const existingToken = await prisma.passwordResetToken.findUnique({
    where: { token },
  });

  if (!existingToken || new Date() > existingToken.expires) {
    return {
      error: "Invalid or expired token. Please request a new link.",
    };
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);

  // Update password and delete token
  await prisma.$transaction([
    prisma.user.update({
      where: {
        email: existingToken.email,
      },
      data: {
        passwordHash,
      },
    }),

    prisma.passwordResetToken.delete({
      where: {
        id: existingToken.id,
      },
    }),
  ]);

  return {
    success: true,
  };
}

/** Action: Set the first password for an invited user. */
export async function setInitialPasswordAction(formData: FormData) {
  const token = formData.get("token");
  const newPassword = formData.get("password");
  const confirmPassword = formData.get("confirmPassword");

  if (
    typeof token !== "string" ||
    typeof newPassword !== "string" ||
    typeof confirmPassword !== "string"
  ) {
    return { error: "All password fields are required." };
  }

  const passwordValidation = validatePassword(newPassword);
  if (passwordValidation) return { error: passwordValidation };
  if (newPassword !== confirmPassword) {
    return { error: "Passwords do not match." };
  }

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const setupToken = await prisma.userSetupToken.findUnique({
    where: { tokenHash },
  });

  if (!setupToken || setupToken.usedAt || setupToken.expiresAt <= new Date()) {
    return { error: "This setup link is invalid or has expired." };
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: setupToken.userId },
      data: { passwordHash, isActive: true },
    }),
    prisma.userSetupToken.update({
      where: { id: setupToken.id },
      data: { usedAt: new Date() },
    }),
  ]);

  return { success: true };
}

/** Action: Change the signed-in user's password. */
export async function changePasswordAction(formData: FormData) {
  const currentPassword = formData.get("currentPassword");
  const newPassword = formData.get("newPassword");
  const confirmPassword = formData.get("confirmPassword");

  if (
    typeof currentPassword !== "string" ||
    typeof newPassword !== "string" ||
    typeof confirmPassword !== "string"
  ) {
    return { error: "All password fields are required." };
  }

  const passwordValidation = validatePassword(newPassword);
  if (passwordValidation) return { error: passwordValidation };

  if (newPassword !== confirmPassword) {
    return { error: "New passwords do not match." };
  }

  if (currentPassword === newPassword) {
    return {
      error: "New password must be different from your current password.",
    };
  }

  const currentUser = await requireUser();
  const user = await prisma.user.findUnique({
    where: { id: currentUser.id },
    select: { passwordHash: true },
  });

  if (
    !user?.passwordHash ||
    !(await bcrypt.compare(currentPassword, user.passwordHash))
  ) {
    return { error: "Current password is incorrect." };
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.user.update({
    where: { id: currentUser.id },
    data: { passwordHash },
  });

  return { success: true };
}
