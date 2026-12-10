"use server";

import crypto from "node:crypto";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { handleActionError } from "@/lib/action-utils";
import type { ActionResult } from "@/types";

const requestResetSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .transform((v) => v.toLowerCase()),
});

const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, "Reset token is missing"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export async function requestPasswordReset(input: {
  email: string;
}): Promise<ActionResult<{ message: string; devResetUrl?: string }>> {
  try {
    const parsed = requestResetSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: "Please enter a valid email address.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { email } = parsed.data;
    const genericMessage =
      "If an account exists for that email, a password reset link has been generated.";

    const user = await db.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true },
    });

    if (!user) {
      return {
        success: true,
        data: { message: genericMessage },
      };
    }

    await db.passwordResetToken.deleteMany({
      where: { email },
    });

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    await db.passwordResetToken.create({
      data: {
        email,
        token: tokenHash,
        expiresAt,
      },
    });

    const relativeResetUrl = `/reset-password?token=${rawToken}`;
    const baseUrl = (process.env.AUTH_URL || "http://localhost:3000").replace(
      /\/$/,
      ""
    );
    const fullResetUrl = `${baseUrl}${relativeResetUrl}`;

    const resendApiKey = process.env.RESEND_API_KEY;
    if (resendApiKey) {
      const fromAddress =
        process.env.EMAIL_FROM || "Sprinto <no-reply@sprinto.dev>";
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [user.email],
          subject: "Reset your Sprinto password",
          html: `<p>Hi ${user.name},</p><p>Click the link below to reset your Sprinto password (valid for 30 minutes):</p><p><a href="${fullResetUrl}">${fullResetUrl}</a></p>`,
        }),
      });

      return {
        success: true,
        data: { message: genericMessage },
      };
    }

    console.info(`\n[Sprinto Password Reset] ${user.email}: ${fullResetUrl}\n`);

    return {
      success: true,
      data: {
        message: genericMessage,
        devResetUrl:
          process.env.NODE_ENV !== "production" ? relativeResetUrl : undefined,
      },
    };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function resetPassword(input: {
  token: string;
  password: string;
}): Promise<ActionResult> {
  let didReset = false;

  try {
    const parsed = resetPasswordSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: "Please check your password requirements.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const tokenHash = hashToken(parsed.data.token);
    const resetRecord = await db.passwordResetToken.findUnique({
      where: { token: tokenHash },
      select: { id: true, email: true, expiresAt: true },
    });

    if (!resetRecord || resetRecord.expiresAt <= new Date()) {
      return {
        success: false,
        error:
          "This reset link is invalid or has expired. Please request a new one.",
      };
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);

    await db.$transaction([
      db.user.update({
        where: { email: resetRecord.email },
        data: { passwordHash },
      }),
      db.passwordResetToken.deleteMany({
        where: { email: resetRecord.email },
      }),
    ]);

    didReset = true;
  } catch (error) {
    return handleActionError(error);
  }

  if (didReset) {
    redirect("/login?reset=success");
  }

  return { success: false, error: "Unable to reset password." };
}
