"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { handleActionError } from "@/lib/action-utils";
import {
  ConflictError,
  NotFoundError,
  requireProjectMembership,
} from "@/lib/permissions";
import type { ActionResult } from "@/types";

const colorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a valid hex code")
  .default("#78716C");

const createColumnSchema = z.object({
  projectId: z.string().cuid(),
  name: z
    .string()
    .trim()
    .min(1, "Column name is required")
    .max(40, "Column name must be at most 40 characters"),
  color: colorSchema,
  isCompleted: z.boolean().default(false),
});

const updateColumnSchema = z.object({
  projectId: z.string().cuid(),
  columnId: z.string().cuid(),
  name: z
    .string()
    .trim()
    .min(1, "Column name is required")
    .max(40, "Column name must be at most 40 characters")
    .optional(),
  color: colorSchema.optional(),
  isCompleted: z.boolean().optional(),
});

const moveColumnSchema = z.object({
  projectId: z.string().cuid(),
  columnId: z.string().cuid(),
  direction: z.enum(["up", "down"]),
});

const deleteColumnSchema = z.object({
  projectId: z.string().cuid(),
  columnId: z.string().cuid(),
  targetColumnId: z.string().cuid().optional(),
});

const createTypeSchema = z.object({
  projectId: z.string().cuid(),
  name: z
    .string()
    .trim()
    .min(1, "Type name is required")
    .max(32, "Type name must be at most 32 characters"),
  color: colorSchema,
});

const deleteTypeSchema = z.object({
  projectId: z.string().cuid(),
  typeId: z.string().cuid(),
});

export async function createWorkflowColumn(
  input: z.infer<typeof createColumnSchema>
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireUser();
    const data = createColumnSchema.parse(input);
    await requireProjectMembership(data.projectId, user.id, Role.ADMIN);

    const existing = await db.workflowColumn.findUnique({
      where: {
        projectId_name: { projectId: data.projectId, name: data.name },
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictError(`A stage named "${data.name}" already exists.`);
    }

    const lastCol = await db.workflowColumn.findFirst({
      where: { projectId: data.projectId },
      orderBy: { position: "desc" },
      select: { position: true },
    });

    const created = await db.workflowColumn.create({
      data: {
        projectId: data.projectId,
        name: data.name,
        color: data.color,
        position: (lastCol?.position ?? -1) + 1,
        isCompleted: data.isCompleted,
      },
      select: { id: true },
    });

    revalidatePath("/");
    revalidatePath(`/projects/${data.projectId}`);
    return { success: true, data: created };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function updateWorkflowColumn(
  input: z.infer<typeof updateColumnSchema>
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = updateColumnSchema.parse(input);
    await requireProjectMembership(data.projectId, user.id, Role.ADMIN);

    const existing = await db.workflowColumn.findFirst({
      where: { id: data.columnId, projectId: data.projectId },
      select: { id: true, name: true },
    });
    if (!existing) {
      throw new NotFoundError("Workflow stage not found.");
    }

    if (data.name && data.name !== existing.name) {
      const duplicate = await db.workflowColumn.findUnique({
        where: {
          projectId_name: { projectId: data.projectId, name: data.name },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictError(`A stage named "${data.name}" already exists.`);
      }
    }

    await db.workflowColumn.update({
      where: { id: existing.id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.color !== undefined ? { color: data.color } : {}),
        ...(data.isCompleted !== undefined
          ? { isCompleted: data.isCompleted }
          : {}),
      },
    });

    revalidatePath("/");
    revalidatePath(`/projects/${data.projectId}`);
    return { success: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function moveWorkflowColumn(
  input: z.infer<typeof moveColumnSchema>
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = moveColumnSchema.parse(input);
    await requireProjectMembership(data.projectId, user.id, Role.ADMIN);

    const columns = await db.workflowColumn.findMany({
      where: { projectId: data.projectId },
      orderBy: { position: "asc" },
      select: { id: true, position: true },
    });

    const idx = columns.findIndex((c) => c.id === data.columnId);
    if (idx === -1) {
      throw new NotFoundError("Workflow stage not found.");
    }

    const swapIdx = data.direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= columns.length) {
      return { success: true, data: undefined };
    }

    const current = columns[idx]!;
    const neighbor = columns[swapIdx]!;

    await db.$transaction([
      db.workflowColumn.update({
        where: { id: current.id },
        data: { position: neighbor.position },
      }),
      db.workflowColumn.update({
        where: { id: neighbor.id },
        data: { position: current.position },
      }),
    ]);

    revalidatePath(`/projects/${data.projectId}`);
    return { success: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteWorkflowColumn(
  input: z.infer<typeof deleteColumnSchema>
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = deleteColumnSchema.parse(input);
    await requireProjectMembership(data.projectId, user.id, Role.ADMIN);

    const totalColumns = await db.workflowColumn.count({
      where: { projectId: data.projectId },
    });
    if (totalColumns <= 1) {
      throw new ConflictError("A project must keep at least one workflow stage.");
    }

    const column = await db.workflowColumn.findFirst({
      where: { id: data.columnId, projectId: data.projectId },
      include: { _count: { select: { tasks: true } } },
    });
    if (!column) {
      throw new NotFoundError("Workflow stage not found.");
    }

    if (column._count.tasks > 0) {
      if (!data.targetColumnId || data.targetColumnId === column.id) {
        throw new ConflictError(
          `This stage has ${column._count.tasks} task(s). Select another stage to move them into first.`
        );
      }

      const target = await db.workflowColumn.findFirst({
        where: { id: data.targetColumnId, projectId: data.projectId },
        select: { id: true },
      });
      if (!target) {
        throw new NotFoundError("Target workflow stage not found.");
      }

      await db.$transaction([
        db.issue.updateMany({
          where: { columnId: column.id, projectId: data.projectId },
          data: { columnId: target.id },
        }),
        db.workflowColumn.delete({ where: { id: column.id } }),
      ]);
    } else {
      await db.workflowColumn.delete({ where: { id: column.id } });
    }

    revalidatePath("/");
    revalidatePath(`/projects/${data.projectId}`);
    return { success: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function createWorkItemType(
  input: z.infer<typeof createTypeSchema>
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireUser();
    const data = createTypeSchema.parse(input);
    await requireProjectMembership(data.projectId, user.id, Role.ADMIN);

    const existing = await db.workItemType.findUnique({
      where: {
        projectId_name: { projectId: data.projectId, name: data.name },
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictError(`A type named "${data.name}" already exists.`);
    }

    const created = await db.workItemType.create({
      data: {
        projectId: data.projectId,
        name: data.name,
        color: data.color,
      },
      select: { id: true },
    });

    revalidatePath(`/projects/${data.projectId}`);
    return { success: true, data: created };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteWorkItemType(
  input: z.infer<typeof deleteTypeSchema>
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = deleteTypeSchema.parse(input);
    await requireProjectMembership(data.projectId, user.id, Role.ADMIN);

    const existing = await db.workItemType.findFirst({
      where: { id: data.typeId, projectId: data.projectId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundError("Task type not found.");
    }

    await db.workItemType.delete({ where: { id: existing.id } });

    revalidatePath(`/projects/${data.projectId}`);
    return { success: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}
