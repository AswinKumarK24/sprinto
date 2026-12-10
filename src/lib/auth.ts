import { cache } from "react";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { loginSchema } from "@/lib/validations";
import { AuthorizationError } from "@/lib/permissions";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: env.AUTH_SECRET,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      id: "credentials",
      name: "Email & Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        try {
          const parsed = loginSchema.safeParse({
            email: credentials?.email,
            password: credentials?.password,
          });
          if (!parsed.success) {
            console.error(
              "[auth] INVALID_INPUT:",
              parsed.error.flatten().fieldErrors
            );
            return null;
          }

          const normalizedEmail = parsed.data.email.trim().toLowerCase();
          const user = await db.user.findUnique({
            where: { email: normalizedEmail },
            select: {
              id: true,
              name: true,
              email: true,
              avatarUrl: true,
              passwordHash: true,
            },
          });

          if (!user || !user.passwordHash) {
            console.error("[auth] USER_NOT_FOUND:", normalizedEmail);
            return null;
          }

          const isValid = await bcrypt.compare(
            parsed.data.password,
            user.passwordHash
          );
          if (!isValid) {
            console.error("[auth] PASSWORD_MISMATCH:", normalizedEmail);
            return null;
          }

          return {
            id: user.id,
            name: user.name,
            email: user.email,
            image: user.avatarUrl,
          };
        } catch (error) {
          console.error("[auth] DB_ERROR during authorize:", error);
          return null;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) {
        token.userId = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && typeof token.userId === "string") {
        session.user.id = token.userId;
      }
      return session;
    },
  },
});

export const getCurrentUser = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  return db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      avatarUrl: true,
    },
  });
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthorizationError("Please sign in to continue.");
  }
  return user;
}
