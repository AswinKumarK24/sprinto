"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { ActivityAction, Role } from "@prisma/client";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { createNotification } from "@/actions/notifications";
import { handleActionError } from "@/lib/action-utils";
import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
  requireProjectMembership,
} from "@/lib/permissions";
import {
  WORKFLOW_TEMPLATES,
  type WorkflowTemplateId,
} from "@/lib/workflow-templates";
import type { ActionResult } from "@/types";

const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateInviteCode(): string {
  const bytes = crypto.randomBytes(4);
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += INVITE_ALPHABET[(bytes[i] ?? 0) % INVITE_ALPHABET.length];
  }
  return `SPR-${suffix}`;
}

async function generateUniqueInviteCode(): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateInviteCode();
    const existing = await db.project.findUnique({
      where: { inviteCode: code },
      select: { id: true },
    });
    if (!existing) return code;
  }
  return `SPR-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

const workflowTemplateSchema = z
  .enum(["ENGINEERING", "PRODUCT_DESIGN", "MARKETING", "OPERATIONS"])
  .default("ENGINEERING");

const projectBaseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters")
    .max(60, "Project name must be at most 60 characters"),
  key: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z][A-Z0-9]{1,5}$/,
      "Key must be 2–6 uppercase letters or numbers starting with a letter"
    ),
  description: z
    .string()
    .trim()
    .max(240, "Description must be at most 240 characters")
    .optional(),
  template: workflowTemplateSchema.optional(),
});

const updateProjectSchema = projectBaseSchema.extend({
  projectId: z.string().min(1, "Project ID is required"),
});

const joinProjectSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, "Enter a valid invite code or project ID")
    .max(64),
});

const inviteMemberSchema = z.object({
  projectId: z.string().min(1),
  email: z.string().trim().email("Enter a valid email address"),
  role: z.nativeEnum(Role).default(Role.MEMBER),
});

const updateMemberRoleSchema = z.object({
  projectId: z.string().min(1),
  memberUserId: z.string().min(1),
  role: z.nativeEnum(Role),
});

const removeMemberSchema = z.object({
  projectId: z.string().min(1),
  memberUserId: z.string().min(1),
});

export type CreateProjectInput = z.infer<typeof projectBaseSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type JoinProjectInput = z.infer<typeof joinProjectSchema>;

export async function createProject(
  input: CreateProjectInput
): Promise<ActionResult<{ projectId: string }>> {
  try {
    const user = await requireUser();
    const parsed = projectBaseSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: "Please check your project details.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { name, key, description } = parsed.data;
    const templateId: WorkflowTemplateId = parsed.data.template ?? "ENGINEERING";
    const templateDef = WORKFLOW_TEMPLATES[templateId];

    const existing = await db.project.findUnique({
      where: { key },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictError(`A project with key "${key}" already exists.`);
    }

    const inviteCode = await generateUniqueInviteCode();

    const project = await db.$transaction(async (tx) => {
      const created = await tx.project.create({
        data: {
          name,
          key,
          description: description || null,
          template: templateId,
          inviteCode,
          members: {
            create: {
              userId: user.id,
              role: Role.ADMIN,
            },
          },
        },
        select: { id: true },
      });

      await tx.workflowColumn.createMany({
        data: templateDef.columns.map((col) => ({
          projectId: created.id,
          name: col.name,
          color: col.color,
          position: col.position,
          isCompleted: col.isCompleted,
        })),
      });

      await tx.workItemType.createMany({
        data: templateDef.types.map((t) => ({
          projectId: created.id,
          name: t.name,
          color: t.color,
        })),
      });

      return created;
    });

    revalidatePath("/");
    return { success: true, data: { projectId: project.id } };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function updateProject(
  input: UpdateProjectInput
): Promise<ActionResult<{ projectId: string }>> {
  try {
    const user = await requireUser();
    const parsed = updateProjectSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: "Please check your project details.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { projectId, name, key, description } = parsed.data;
    await requireProjectMembership(projectId, user.id, Role.ADMIN);

    const existingKey = await db.project.findFirst({
      where: {
        key,
        NOT: { id: projectId },
      },
      select: { id: true },
    });

    if (existingKey) {
      throw new ConflictError(`Another project already uses key "${key}".`);
    }

    await db.project.update({
      where: { id: projectId },
      data: {
        name,
        key,
        description: description || null,
      },
    });

    revalidatePath("/");
    revalidatePath(`/projects/${projectId}`);
    return { success: true, data: { projectId } };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteProject(
  projectId: string
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    await requireProjectMembership(projectId, user.id, Role.ADMIN);

    await db.project.delete({
      where: { id: projectId },
    });

    revalidatePath("/");
    return { success: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function regenerateInviteCode(
  projectId: string
): Promise<ActionResult<{ inviteCode: string }>> {
  try {
    const user = await requireUser();
    await requireProjectMembership(projectId, user.id, Role.ADMIN);

    const inviteCode = await generateUniqueInviteCode();
    await db.project.update({
      where: { id: projectId },
      data: { inviteCode },
    });

    revalidatePath("/");
    revalidatePath(`/projects/${projectId}`);
    return { success: true, data: { inviteCode } };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function joinProject(
  input: JoinProjectInput
): Promise<ActionResult<{ projectId: string; projectName: string }>> {
  try {
    const user = await requireUser();
    const parsed = joinProjectSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: "Enter a valid invite code or project ID.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const raw = parsed.data.code.trim();
    const normalizedCode = raw.toUpperCase();

    const project = await db.project.findFirst({
      where: {
        OR: [{ inviteCode: normalizedCode }, { id: raw }],
      },
      select: { id: true, name: true },
    });

    if (!project) {
      throw new NotFoundError(
        "No project found with that invite code or project ID."
      );
    }

    const existingMembership = await db.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId: project.id,
          userId: user.id,
        },
      },
      select: { id: true },
    });

    if (existingMembership) {
      throw new ConflictError(`You are already a member of ${project.name}.`);
    }

    await db.$transaction([
      db.projectMember.create({
        data: {
          projectId: project.id,
          userId: user.id,
          role: Role.MEMBER,
        },
      }),
      db.activityLog.create({
        data: {
          projectId: project.id,
          actorId: user.id,
          action: ActivityAction.MEMBER_JOINED,
          metadata: { memberName: user.name },
        },
      }),
    ]);

    revalidatePath("/");
    revalidatePath(`/projects/${project.id}`);
    revalidatePath(`/projects/${project.id}/activity`);
    return {
      success: true,
      data: { projectId: project.id, projectName: project.name },
    };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function inviteMemberByEmail(
  input: z.infer<typeof inviteMemberSchema>
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const parsed = inviteMemberSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: "Please provide a valid email and role.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { projectId, email, role } = parsed.data;
    await requireProjectMembership(projectId, user.id, Role.ADMIN);

    const targetUser = await db.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { id: true, name: true },
    });

    if (!targetUser) {
      throw new NotFoundError(
        "No registered Sprinto account found with that email."
      );
    }

    const existing = await db.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId,
          userId: targetUser.id,
        },
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictError(`${targetUser.name} is already a project member.`);
    }

    await db.projectMember.create({
      data: {
        projectId,
        userId: targetUser.id,
        role,
      },
    });

    revalidatePath("/");
    revalidatePath(`/projects/${projectId}`);
    return { success: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function updateMemberRole(
  input: z.infer<typeof updateMemberRoleSchema>
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const parsed = updateMemberRoleSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: "Invalid role update request.",
      };
    }

    const { projectId, memberUserId, role } = parsed.data;
    await requireProjectMembership(projectId, user.id, Role.ADMIN);

    if (role !== Role.ADMIN) {
      const adminCount = await db.projectMember.count({
        where: { projectId, role: Role.ADMIN },
      });
      const target = await db.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId: memberUserId } },
        select: { role: true },
      });
      if (target?.role === Role.ADMIN && adminCount <= 1) {
        throw new AuthorizationError(
          "A project must have at least one Admin."
        );
      }
    }

    await db.projectMember.update({
      where: { projectId_userId: { projectId, userId: memberUserId } },
      data: { role },
    });

    await createNotification({
      userId: memberUserId,
      actorId: user.id,
      projectId,
      type: "ROLE_CHANGED",
      message: `${user.name} updated your role to ${role}`,
      link: `/projects/${projectId}`,
    });

    revalidatePath("/");
    revalidatePath(`/projects/${projectId}`);
    return { success: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function removeMember(
  input: z.infer<typeof removeMemberSchema>
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const parsed = removeMemberSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: "Invalid member removal request.",
      };
    }

    const { projectId, memberUserId } = parsed.data;
    await requireProjectMembership(projectId, user.id, Role.ADMIN);

    const target = await db.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: memberUserId } },
      select: { role: true },
    });

    if (!target) {
      throw new NotFoundError("Member not found in this project.");
    }

    if (target.role === Role.ADMIN) {
      const adminCount = await db.projectMember.count({
        where: { projectId, role: Role.ADMIN },
      });
      if (adminCount <= 1) {
        throw new AuthorizationError(
          "Cannot remove the last Admin from a project."
        );
      }
    }

    await db.projectMember.delete({
      where: { projectId_userId: { projectId, userId: memberUserId } },
    });

    revalidatePath("/");
    revalidatePath(`/projects/${projectId}`);
    return { success: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}
