"use server";

import { revalidatePath } from "next/cache";
import { AuthError } from "next-auth";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, signIn, signOut } from "@/lib/auth";
import { handleActionError } from "@/lib/action-utils";
import { ConflictError } from "@/lib/permissions";
import {
  loginSchema,
  registerSchema,
  type LoginInput,
  type RegisterInput,
} from "@/lib/validations";
import type { ActionResult } from "@/types";

function sanitizeCallbackUrl(raw?: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/";
  }
  return raw;
}

export async function signInWithCredentials(
  input: LoginInput & { callbackUrl?: string }
): Promise<ActionResult> {
  try {
    const parsed = loginSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: "Please enter a valid email and password.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const redirectTo = sanitizeCallbackUrl(input.callbackUrl);

    await signIn("credentials", {
      email: parsed.data.email.trim().toLowerCase(),
      password: parsed.data.password,
      redirectTo,
    });

    return { success: true, data: undefined };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        success: false,
        error: "An account with this email already exists. Please sign in.",
      };
    }
    if (error instanceof AuthError) {
      return {
        success: false,
        error: "Invalid email or password. Please try again.",
      };
    }
    throw error; // Re-throw NEXT_REDIRECT so Next.js navigates
  }
}

export async function registerUser(
  input: RegisterInput & { callbackUrl?: string }
): Promise<ActionResult> {
  try {
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: "Please check your registration details.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const existing = await db.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictError(
        "An account with this email already exists. Please sign in."
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);

    await db.user.create({
      data: {
        name: parsed.data.name,
        email: normalizedEmail,
        passwordHash,
        isDemo: false,
      },
      select: { id: true },
    });

    const redirectTo = sanitizeCallbackUrl(input.callbackUrl);

    await signIn("credentials", {
      email: normalizedEmail,
      password: parsed.data.password,
      redirectTo,
    });

    return { success: true, data: undefined };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        success: false,
        error: "An account with this email already exists. Please sign in.",
      };
    }
    if (error instanceof AuthError) {
      return {
        success: false,
        error: "Account created, but automatic sign-in failed. Please sign in.",
      };
    }
    if (
      error &&
      typeof error === "object" &&
      "digest" in error &&
      String(error.digest).startsWith("NEXT_REDIRECT")
    ) {
      throw error;
    }
    return handleActionError(error);
  }
}

export async function signOutUser() {
  await signOut({ redirectTo: "/login" });
}

const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters")
    .max(80, "Display name must be at most 80 characters"),
});

export async function updateProfile(input: {
  name: string;
}): Promise<ActionResult<{ name: string }>> {
  try {
    const user = await requireUser();
    const parsed = updateProfileSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: "Display name must be between 2 and 80 characters.",
      };
    }

    await db.user.update({
      where: { id: user.id },
      data: { name: parsed.data.name },
    });

    revalidatePath("/");
    return { success: true, data: { name: parsed.data.name } };
  } catch (error) {
    return handleActionError(error);
  }
}
