import { authConfig } from "@/auth/auth.config";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validations/auth";
import bcrypt from "bcryptjs";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

/**
 * Full Auth.js config — Node runtime only (imports Prisma + bcryptjs).
 * Used by src/app/api/auth/[...nextauth]/route.ts and by every server
 * action that needs `auth()` to read the current session.
 *
 * Credentials-only by design: CQMS is an internal tool provisioned by an
 * Admin (see "AI coding rules" — no new libraries/providers without
 * approval), so there's no self-serve signup flow and no OAuth provider.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = loginSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || !user.isActive) return null;

        if (!user.passwordHash) return null;

        const passwordsMatch = await bcrypt.compare(
          password,
          user.passwordHash,
        );
        if (!passwordsMatch) return null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],
});
