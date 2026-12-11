"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { AuthError } from "next-auth";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, signIn, signOut } from "@/lib/auth";
import { handleActionError } from "@/lib/action-utils";
import { ConflictError } from "@/lib/permissions";
import { WORKFLOW_TEMPLATES } from "@/lib/workflow-templates";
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
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Please enter a valid email and password.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const redirectTo = sanitizeCallbackUrl(input.callbackUrl);

  try {
    await signIn("credentials", {
      email: parsed.data.email.trim().toLowerCase(),
      password: parsed.data.password,
      redirectTo,
    });

    return { success: true, data: undefined };
  } catch (error) {
    if (isRedirectError(error)) {
      throw error;
    }
    if (error instanceof AuthError) {
      return {
        success: false,
        error: "Invalid email or password. Please try again.",
      };
    }
    throw error;
  }
}

export async function registerUser(
  input: RegisterInput & { callbackUrl?: string }
): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Please check your registration details.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();

  try {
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
  } catch (error) {
    if (
      error instanceof ConflictError ||
      (error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002")
    ) {
      return {
        success: false,
        error: "An account with this email already exists. Please sign in.",
      };
    }
    return handleActionError(error);
  }

  const redirectTo = sanitizeCallbackUrl(input.callbackUrl);

  try {
    await signIn("credentials", {
      email: normalizedEmail,
      password: parsed.data.password,
      redirectTo,
    });

    return { success: true, data: undefined };
  } catch (error) {
    if (isRedirectError(error)) {
      throw error;
    }
    if (error instanceof AuthError) {
      return {
        success: false,
        error: "Account created, but automatic sign-in failed. Please sign in.",
      };
    }
    throw error; // Re-throw NEXT_REDIRECT so Next.js navigates
  }
}

export async function signInWithOAuth(
  provider: "google" | "github",
  callbackUrl?: string
) {
  const redirectTo = sanitizeCallbackUrl(callbackUrl);
  await signIn(provider, { redirectTo });
}

const DEMO_EMAIL = "demo@sprinto.app";
const DEMO_PASSWORD =
  process.env.DEMO_USER_PASSWORD ?? "SprintoDemo!2026";

export async function loginAsDemoUser(
  callbackUrl?: string
): Promise<ActionResult> {
  const redirectTo = sanitizeCallbackUrl(callbackUrl);

  try {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

    const demoUser = await db.user.upsert({
      where: { email: DEMO_EMAIL },
      update: {
        name: "Alex Rivera",
        isDemo: true,
        passwordHash,
      },
      create: {
        name: "Alex Rivera",
        email: DEMO_EMAIL,
        isDemo: true,
        passwordHash,
      },
      select: { id: true },
    });

    const membershipCount = await db.projectMember.count({
      where: { userId: demoUser.id },
    });

    if (membershipCount === 0) {
      const template = WORKFLOW_TEMPLATES.ENGINEERING;
      const existingSpl = await db.project.findUnique({
        where: { key: "SPL" },
        select: { id: true },
      });
      const projectKey = existingSpl
        ? `SPL${crypto.randomBytes(1).toString("hex").toUpperCase()}`
        : "SPL";
      const inviteCode = `SPR-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

      await db.$transaction(async (tx) => {
        const project = await tx.project.create({
          data: {
            key: projectKey,
            name: "Sprinto Product Launch",
            description:
              "Coordinate engineering, QA, and release milestones for launch.",
            template: "ENGINEERING",
            inviteCode,
            issueCounter: 4,
          },
          select: { id: true, key: true },
        });

        await tx.projectMember.create({
          data: {
            projectId: project.id,
            userId: demoUser.id,
            role: "ADMIN",
          },
        });

        const columns = await Promise.all(
          template.columns.map((col) =>
            tx.workflowColumn.create({
              data: {
                projectId: project.id,
                name: col.name,
                color: col.color,
                position: col.position,
                isCompleted: col.isCompleted,
              },
              select: { id: true, name: true },
            })
          )
        );

        const types = await Promise.all(
          template.types.map((t) =>
            tx.workItemType.create({
              data: {
                projectId: project.id,
                name: t.name,
                color: t.color,
              },
              select: { id: true, name: true },
            })
          )
        );

        const colMap = new Map(columns.map((c) => [c.name, c.id]));
        const typeMap = new Map(types.map((t) => [t.name, t.id]));

        const now = new Date();
        const inTwoWeeks = new Date(now.getTime() + 14 * 86400000);
        const tomorrow = new Date(now.getTime() + 86400000);
        const inThreeDays = new Date(now.getTime() + 3 * 86400000);
        const inFiveDays = new Date(now.getTime() + 5 * 86400000);

        const phase = await tx.sprint.create({
          data: {
            projectId: project.id,
            name: "Phase 1 — Launch Readiness",
            goal: "Ship core onboarding, auth, and production telemetry.",
            status: "ACTIVE",
            startDate: now,
            endDate: inTwoWeeks,
          },
          select: { id: true },
        });

        const fallbackColId = columns[0]?.id ?? "";
        const inProgressColId = colMap.get("In Progress") ?? fallbackColId;
        const toDoColId = colMap.get("To Do") ?? fallbackColId;
        const upcomingColId = colMap.get("Upcoming") ?? fallbackColId;
        const doneColId =
          colMap.get("Done") ??
          columns[columns.length - 1]?.id ??
          fallbackColId;

        const milestoneTypeId = typeMap.get("Milestone") ?? types[0]?.id ?? null;
        const fixTypeId = typeMap.get("Fix") ?? types[0]?.id ?? null;
        const taskTypeId = typeMap.get("Task") ?? types[0]?.id ?? null;

        await tx.issue.create({
          data: {
            key: `${project.key}-1`,
            number: 1,
            title: "Configure production auth & OAuth providers",
            description:
              "Verify Google, GitHub, and credential login flows behind HTTPS.",
            columnId: doneColId,
            priority: "HIGH",
            typeId: milestoneTypeId,
            position: 0,
            projectId: project.id,
            sprintId: phase.id,
            reporterId: demoUser.id,
            assigneeId: demoUser.id,
          },
        });

        const activeTask = await tx.issue.create({
          data: {
            key: `${project.key}-2`,
            number: 2,
            title: "Finalize launch checklist & smoke tests",
            description:
              "Walk through project creation, task drag-and-drop, and invite links.",
            columnId: inProgressColId,
            priority: "URGENT",
            typeId: taskTypeId,
            position: 0,
            projectId: project.id,
            sprintId: phase.id,
            reporterId: demoUser.id,
            assigneeId: demoUser.id,
            dueDate: tomorrow,
          },
          select: { id: true },
        });

        await tx.subtask.createMany({
          data: [
            {
              taskId: activeTask.id,
              title: "Verify /api/health database check",
              isCompleted: true,
              position: 0,
            },
            {
              taskId: activeTask.id,
              title: "Test shareable project invite link",
              isCompleted: false,
              position: 1,
            },
          ],
        });

        await tx.issue.create({
          data: {
            key: `${project.key}-3`,
            number: 3,
            title: "Audit mobile board responsiveness",
            columnId: toDoColId,
            priority: "MEDIUM",
            typeId: fixTypeId,
            position: 0,
            projectId: project.id,
            sprintId: phase.id,
            reporterId: demoUser.id,
            assigneeId: demoUser.id,
            dueDate: inThreeDays,
          },
        });

        await tx.issue.create({
          data: {
            key: `${project.key}-4`,
            number: 4,
            title: "Prepare customer release notes",
            columnId: upcomingColId,
            priority: "LOW",
            typeId: taskTypeId,
            position: 0,
            projectId: project.id,
            sprintId: null,
            reporterId: demoUser.id,
            dueDate: inFiveDays,
          },
        });
      });
    }
  } catch (error) {
    return handleActionError(error);
  }

  try {
    await signIn("credentials", {
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      redirectTo,
    });

    return { success: true, data: undefined };
  } catch (error) {
    if (isRedirectError(error)) {
      throw error;
    }
    if (error instanceof AuthError) {
      return {
        success: false,
        error: "Unable to start demo session. Please try again.",
      };
    }
    throw error;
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
