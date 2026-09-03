import type { Role } from "@prisma/client";
import type { DefaultSession } from "next-auth";

/**
 * Augments Auth.js's built-in types so `session.user.role` and
 * `session.user.id` are typed everywhere instead of `any`.
 */
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
    } & DefaultSession["user"];
  }

  interface User {
    role: Role;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: Role;
  }
}
