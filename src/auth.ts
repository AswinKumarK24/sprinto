import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { authConfig } from "@/auth.config";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { loginSchema } from "@/lib/validations";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(db),
  secret: env.AUTH_SECRET,
  session: {
    strategy: "jwt",
  },
  providers: [
    ...authConfig.providers,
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
              image: true,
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
            image: user.image ?? user.avatarUrl,
          };
        } catch (error) {
          console.error("[auth] DB_ERROR during authorize:", error);
          return null;
        }
      },
    }),
  ],
});
