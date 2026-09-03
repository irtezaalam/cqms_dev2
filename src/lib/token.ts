import { prisma } from "@/lib/prisma";
import crypto from "crypto";

export async function generatePasswordResetToken(email: string) {
  const token = crypto.randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 3600 * 1000); // Token expires in 1 hour

  // Delete any existing token for this email
  await prisma.passwordResetToken.deleteMany({
    where: { email },
  });

  // Create new token entry
  const resetToken = await prisma.passwordResetToken.create({
    data: {
      email,
      token,
      expires,
    },
  });

  return resetToken;
}
