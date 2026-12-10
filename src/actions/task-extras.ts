"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { handleActionError } from "@/lib/action-utils";
import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
  requireProjectMembership,
} from "@/lib/permissions";
import {
  getSupabaseAdmin,
  TASK_ATTACHMENTS_BUCKET,
} from "@/lib/supabase-admin";
import type { ActionResult, SubtaskItem, TaskAttachmentItem, TaskDependencyItem } from "@/types";

const createSubtaskSchema = z.object({
  taskId: z.string().cuid(),
  title: z.string().trim().min(1, "Subtask title is required").max(200),
});

const toggleSubtaskSchema = z.object({
  subtaskId: z.string().cuid(),
  isCompleted: z.boolean(),
});

const deleteSubtaskSchema = z.object({
  subtaskId: z.string().cuid(),
});

const addDependencySchema = z.object({
  blockedTaskId: z.string().cuid(),
  blockingTaskId: z.string().cuid(),
});

const removeDependencySchema = z.object({
  dependencyId: z.string().cuid(),
});

const addLinkSchema = z.object({
  taskId: z.string().cuid(),
  title: z.string().trim().min(1, "Title is required").max(120),
  url: z
    .string()
    .trim()
    .url("Enter a valid URL (including https://)")
    .refine(
      (val) => val.startsWith("https://") || val.startsWith("http://"),
      "URL must start with http:// or https://"
    ),
});

const deleteAttachmentSchema = z.object({
  attachmentId: z.string().cuid(),
});

export async function createSubtask(
  input: z.infer<typeof createSubtaskSchema>
): Promise<ActionResult<SubtaskItem>> {
  try {
    const user = await requireUser();
    const data = createSubtaskSchema.parse(input);

    const task = await db.issue.findUnique({
      where: { id: data.taskId },
      select: { id: true, projectId: true },
    });
    if (!task) throw new NotFoundError("Task not found.");

    await requireProjectMembership(task.projectId, user.id, Role.MEMBER);

    const last = await db.subtask.findFirst({
      where: { taskId: task.id },
      orderBy: { position: "desc" },
      select: { position: true },
    });

    const created = await db.subtask.create({
      data: {
        taskId: task.id,
        title: data.title,
        position: (last?.position ?? -1) + 1,
      },
    });

    revalidatePath(`/projects/${task.projectId}`);
    return {
      success: true,
      data: {
        id: created.id,
        taskId: created.taskId,
        title: created.title,
        isCompleted: created.isCompleted,
        position: created.position,
        createdAt: created.createdAt.toISOString(),
      },
    };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function toggleSubtask(
  input: z.infer<typeof toggleSubtaskSchema>
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = toggleSubtaskSchema.parse(input);

    const subtask = await db.subtask.findUnique({
      where: { id: data.subtaskId },
      select: { id: true, task: { select: { projectId: true } } },
    });
    if (!subtask) throw new NotFoundError("Subtask not found.");

    await requireProjectMembership(subtask.task.projectId, user.id, Role.MEMBER);

    await db.subtask.update({
      where: { id: subtask.id },
      data: { isCompleted: data.isCompleted },
    });

    revalidatePath(`/projects/${subtask.task.projectId}`);
    return { success: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteSubtask(
  input: z.infer<typeof deleteSubtaskSchema>
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = deleteSubtaskSchema.parse(input);

    const subtask = await db.subtask.findUnique({
      where: { id: data.subtaskId },
      select: { id: true, task: { select: { projectId: true } } },
    });
    if (!subtask) throw new NotFoundError("Subtask not found.");

    await requireProjectMembership(subtask.task.projectId, user.id, Role.MEMBER);

    await db.subtask.delete({ where: { id: subtask.id } });

    revalidatePath(`/projects/${subtask.task.projectId}`);
    return { success: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function addTaskDependency(
  input: z.infer<typeof addDependencySchema>
): Promise<ActionResult<TaskDependencyItem>> {
  try {
    const user = await requireUser();
    const data = addDependencySchema.parse(input);

    if (data.blockedTaskId === data.blockingTaskId) {
      throw new ConflictError("A task cannot block itself.");
    }

    const [blocked, blocking] = await Promise.all([
      db.issue.findUnique({
        where: { id: data.blockedTaskId },
        select: { id: true, projectId: true },
      }),
      db.issue.findUnique({
        where: { id: data.blockingTaskId },
        select: {
          id: true,
          key: true,
          title: true,
          projectId: true,
          column: { select: { name: true, isCompleted: true } },
        },
      }),
    ]);

    if (!blocked || !blocking) {
      throw new NotFoundError("Task not found.");
    }

    if (blocked.projectId !== blocking.projectId) {
      throw new ConflictError("Dependencies must belong to the same project.");
    }

    await requireProjectMembership(blocked.projectId, user.id, Role.MEMBER);

    // Prevent direct circular dependency
    const reverse = await db.taskDependency.findUnique({
      where: {
        blockedTaskId_blockingTaskId: {
          blockedTaskId: blocking.id,
          blockingTaskId: blocked.id,
        },
      },
      select: { id: true },
    });

    if (reverse) {
      throw new ConflictError(
        `${blocking.key} is already blocked by this task.`
      );
    }

    const existing = await db.taskDependency.findUnique({
      where: {
        blockedTaskId_blockingTaskId: {
          blockedTaskId: blocked.id,
          blockingTaskId: blocking.id,
        },
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictError(`${blocking.key} is already added as a blocker.`);
    }

    const created = await db.taskDependency.create({
      data: {
        blockedTaskId: blocked.id,
        blockingTaskId: blocking.id,
      },
    });

    revalidatePath(`/projects/${blocked.projectId}`);
    return {
      success: true,
      data: {
        id: created.id,
        taskId: blocking.id,
        key: blocking.key,
        title: blocking.title,
        isCompleted: blocking.column.isCompleted,
        columnName: blocking.column.name,
      },
    };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function removeTaskDependency(
  input: z.infer<typeof removeDependencySchema>
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = removeDependencySchema.parse(input);

    const dep = await db.taskDependency.findUnique({
      where: { id: data.dependencyId },
      select: { id: true, blockedTask: { select: { projectId: true } } },
    });
    if (!dep) throw new NotFoundError("Dependency not found.");

    await requireProjectMembership(
      dep.blockedTask.projectId,
      user.id,
      Role.MEMBER
    );

    await db.taskDependency.delete({ where: { id: dep.id } });

    revalidatePath(`/projects/${dep.blockedTask.projectId}`);
    return { success: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function addTaskLink(
  input: z.infer<typeof addLinkSchema>
): Promise<ActionResult<TaskAttachmentItem>> {
  try {
    const user = await requireUser();
    const data = addLinkSchema.parse(input);

    const task = await db.issue.findUnique({
      where: { id: data.taskId },
      select: { id: true, projectId: true },
    });
    if (!task) throw new NotFoundError("Task not found.");

    await requireProjectMembership(task.projectId, user.id, Role.MEMBER);

    const created = await db.taskAttachment.create({
      data: {
        taskId: task.id,
        uploadedById: user.id,
        type: "LINK",
        title: data.title,
        url: data.url,
      },
      include: {
        uploadedBy: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
    });

    revalidatePath(`/projects/${task.projectId}`);
    return {
      success: true,
      data: {
        id: created.id,
        taskId: created.taskId,
        type: "LINK",
        title: created.title,
        url: created.url,
        fileSize: created.fileSize,
        createdAt: created.createdAt.toISOString(),
        uploadedBy: created.uploadedBy,
      },
    };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteTaskAttachment(
  input: z.infer<typeof deleteAttachmentSchema>
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = deleteAttachmentSchema.parse(input);

    const attachment = await db.taskAttachment.findUnique({
      where: { id: data.attachmentId },
      select: {
        id: true,
        type: true,
        url: true,
        uploadedById: true,
        task: { select: { projectId: true } },
      },
    });
    if (!attachment) throw new NotFoundError("Attachment not found.");

    const role = await requireProjectMembership(
      attachment.task.projectId,
      user.id,
      Role.MEMBER
    );

    if (role !== Role.ADMIN && attachment.uploadedById !== user.id) {
      throw new AuthorizationError(
        "Only project admins or the uploader can delete this attachment."
      );
    }

    if (attachment.type === "FILE") {
      const supabaseAdmin = getSupabaseAdmin();
      const marker = `/storage/v1/object/public/${TASK_ATTACHMENTS_BUCKET}/`;
      const markerIdx = attachment.url.indexOf(marker);
      if (supabaseAdmin && markerIdx !== -1) {
        const storagePath = decodeURIComponent(
          attachment.url.slice(markerIdx + marker.length)
        );
        const { error: removeError } = await supabaseAdmin.storage
          .from(TASK_ATTACHMENTS_BUCKET)
          .remove([storagePath]);
        if (removeError) {
          console.error("[deleteTaskAttachment] Storage remove error:", removeError);
        }
      }
    }

    await db.taskAttachment.delete({ where: { id: attachment.id } });

    revalidatePath(`/projects/${attachment.task.projectId}`);
    return { success: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}
