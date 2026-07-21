import type { NextAuthConfig } from "next-auth";

/**
 * Edge-safe Auth.js config.
 *
 * Next.js middleware runs on the Edge runtime, which cannot use Prisma's
 * Node-only client. The standard Auth.js v5 split is:
 *   - auth.config.ts: providers/callbacks that are edge-safe, used by
 *     middleware for routing decisions only.
 *   - auth.ts: the full config (this one extended with the Credentials
 *     provider + Prisma lookup), used in route handlers and server actions
 *     where the Node runtime is available.
 *
 * Do not import "@/lib/prisma" or "bcryptjs" into this file.
 */
export const authConfig: NextAuthConfig = {
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  providers: [], // populated in auth.ts
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user;
      const { pathname } = request.nextUrl;

      const isPublicPath = pathname === "/login" || pathname.startsWith("/api/auth");
      if (isPublicPath) return true;

      return isLoggedIn;
    },
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.id = user.id;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as typeof session.user.role;
      }
      return session;
    },
  },
};
