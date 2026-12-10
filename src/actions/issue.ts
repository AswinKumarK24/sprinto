"use server";

import { revalidatePath } from "next/cache";
import { ActivityAction, Prisma, Role } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import {
  AuthorizationError,
  NotFoundError,
  canDeleteIssue,
  requireProjectMembership,
} from "@/lib/permissions";
import { handleActionError } from "@/lib/action-utils";
import {
  createIssueSchema,
  deleteIssueSchema,
  moveIssueStatusSchema,
  updateIssueSchema,
  type CreateIssueInput,
  type DeleteIssueInput,
  type MoveIssueStatusInput,
  type UpdateIssueInput,
} from "@/lib/validations";
import { createNotification } from "@/actions/notifications";
import { getIssueDetail } from "@/lib/queries/issues";
import type { ActionResult, IssueDetail } from "@/types";

export async function createIssue(
  input: CreateIssueInput
): Promise<ActionResult<{ id: string; key: string }>> {
  try {
    const user = await requireUser();
    const data = createIssueSchema.parse(input);

    await requireProjectMembership(data.projectId, user.id, Role.MEMBER);

    const targetColumn = data.columnId
      ? await db.workflowColumn.findFirst({
          where: { id: data.columnId, projectId: data.projectId },
          select: { id: true, name: true },
        })
      : await db.workflowColumn.findFirst({
          where: { projectId: data.projectId },
          orderBy: { position: "asc" },
          select: { id: true, name: true },
        });

    if (!targetColumn) {
      throw new NotFoundError("Selected workflow stage does not belong to this project.");
    }

    if (data.typeId) {
      const itemType = await db.workItemType.findFirst({
        where: { id: data.typeId, projectId: data.projectId },
        select: { id: true },
      });
      if (!itemType) {
        throw new NotFoundError("Selected task type does not belong to this project.");
      }
    }

    if (data.sprintId) {
      const sprint = await db.sprint.findFirst({
        where: { id: data.sprintId, projectId: data.projectId },
        select: { id: true },
      });
      if (!sprint) {
        throw new NotFoundError("Selected cycle does not belong to this project.");
      }
    }

    if (data.assigneeId) {
      await requireProjectMembership(data.projectId, data.assigneeId, Role.VIEWER);
    }

    const created = await db.$transaction(async (tx) => {
      const updatedProject = await tx.project.update({
        where: { id: data.projectId },
        data: { issueCounter: { increment: 1 } },
        select: { key: true, issueCounter: true },
      });

      const lastIssue = await tx.issue.findFirst({
        where: { projectId: data.projectId, columnId: targetColumn.id },
        orderBy: { position: "desc" },
        select: { position: true },
      });

      const nextPosition = (lastIssue?.position ?? 0) + 100;
      const issueKey = `${updatedProject.key}-${updatedProject.issueCounter}`;

      const issue = await tx.issue.create({
        data: {
          projectId: data.projectId,
          number: updatedProject.issueCounter,
          key: issueKey,
          title: data.title,
          description: data.description ?? null,
          columnId: targetColumn.id,
          priority: data.priority,
          typeId: data.typeId ?? null,
          position: nextPosition,
          sprintId: data.sprintId ?? null,
          assigneeId: data.assigneeId ?? null,
          dueDate: data.dueDate ? new Date(data.dueDate) : null,
          recurrence: data.recurrence ?? null,
          reporterId: user.id,
        },
        select: { id: true, key: true },
      });

      await tx.activityLog.create({
        data: {
          projectId: data.projectId,
          issueId: issue.id,
          actorId: user.id,
          action: ActivityAction.ISSUE_CREATED,
          metadata: {
            issueKey: issue.key,
            title: data.title,
            stage: targetColumn.name,
          },
        },
      });

      return issue;
    });

    revalidatePath(`/projects/${data.projectId}`);
    revalidatePath(`/projects/${data.projectId}/sprints`);
    revalidatePath(`/projects/${data.projectId}/activity`);

    if (data.assigneeId) {
      await createNotification({
        userId: data.assigneeId,
        actorId: user.id,
        projectId: data.projectId,
        type: "ASSIGNED",
        message: `${user.name} assigned you to ${created.key}: ${data.title}`,
        link: `/projects/${data.projectId}/issues/${created.id}`,
      });
    }

    return { success: true, data: created };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function updateIssue(
  input: UpdateIssueInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireUser();
    const data = updateIssueSchema.parse(input);

    const existing = await db.issue.findUnique({
      where: { id: data.issueId },
      select: {
        id: true,
        key: true,
        projectId: true,
        title: true,
        description: true,
        columnId: true,
        column: { select: { name: true, isCompleted: true } },
        priority: true,
        typeId: true,
        sprintId: true,
        assigneeId: true,
        dueDate: true,
        recurrence: true,
        subtasks: {
          orderBy: { position: "asc" },
          select: { title: true, position: true },
        },
      },
    });

    if (!existing) {
      throw new NotFoundError("Task not found.");
    }

    await requireProjectMembership(existing.projectId, user.id, Role.MEMBER);

    let nextColumnName: string | null = null;
    let nextColumnCompleted = false;
    if (data.columnId) {
      const col = await db.workflowColumn.findFirst({
        where: { id: data.columnId, projectId: existing.projectId },
        select: { id: true, name: true, isCompleted: true },
      });
      if (!col) {
        throw new NotFoundError("Selected stage does not belong to this project.");
      }
      nextColumnName = col.name;
      nextColumnCompleted = col.isCompleted;
    }

    if (data.typeId) {
      const itemType = await db.workItemType.findFirst({
        where: { id: data.typeId, projectId: existing.projectId },
        select: { id: true },
      });
      if (!itemType) {
        throw new NotFoundError("Selected type does not belong to this project.");
      }
    }

    if (data.sprintId) {
      const sprint = await db.sprint.findFirst({
        where: { id: data.sprintId, projectId: existing.projectId },
        select: { id: true },
      });
      if (!sprint) {
        throw new NotFoundError("Selected cycle does not belong to this project.");
      }
    }

    if (data.assigneeId) {
      await requireProjectMembership(
        existing.projectId,
        data.assigneeId,
        Role.VIEWER
      );
    }

    await db.$transaction(async (tx) => {
      await tx.issue.update({
        where: { id: existing.id },
        data: {
          title: data.title ?? existing.title,
          description:
            data.description !== undefined
              ? data.description
              : existing.description,
          columnId: data.columnId ?? existing.columnId,
          priority: data.priority ?? existing.priority,
          typeId: data.typeId !== undefined ? data.typeId : existing.typeId,
          sprintId:
            data.sprintId !== undefined ? data.sprintId : existing.sprintId,
          assigneeId:
            data.assigneeId !== undefined
              ? data.assigneeId
              : existing.assigneeId,
          dueDate:
            data.dueDate !== undefined
              ? data.dueDate
                ? new Date(data.dueDate)
                : null
              : undefined,
          recurrence:
            data.recurrence !== undefined
              ? data.recurrence
              : existing.recurrence,
        },
      });

      const logs: Prisma.ActivityLogCreateManyInput[] = [];

      if (data.columnId && data.columnId !== existing.columnId && nextColumnName) {
        logs.push({
          projectId: existing.projectId,
          issueId: existing.id,
          actorId: user.id,
          action: ActivityAction.STATUS_CHANGED,
          metadata: {
            issueKey: existing.key,
            from: existing.column.name,
            to: nextColumnName,
          },
        });
      }

      if (data.priority && data.priority !== existing.priority) {
        logs.push({
          projectId: existing.projectId,
          issueId: existing.id,
          actorId: user.id,
          action: ActivityAction.PRIORITY_CHANGED,
          metadata: {
            issueKey: existing.key,
            from: existing.priority,
            to: data.priority,
          },
        });
      }

      if (
        data.assigneeId !== undefined &&
        data.assigneeId !== existing.assigneeId
      ) {
        logs.push({
          projectId: existing.projectId,
          issueId: existing.id,
          actorId: user.id,
          action: ActivityAction.ASSIGNEE_CHANGED,
          metadata: {
            issueKey: existing.key,
            from: existing.assigneeId,
            to: data.assigneeId,
          },
        });
      }

      if (data.sprintId !== undefined && data.sprintId !== existing.sprintId) {
        logs.push({
          projectId: existing.projectId,
          issueId: existing.id,
          actorId: user.id,
          action: ActivityAction.SPRINT_CHANGED,
          metadata: {
            issueKey: existing.key,
            from: existing.sprintId,
            to: data.sprintId,
          },
        });
      }

      if (
        logs.length === 0 &&
        ((data.title && data.title !== existing.title) ||
          (data.description !== undefined &&
            data.description !== existing.description) ||
          (data.typeId !== undefined && data.typeId !== existing.typeId))
      ) {
        logs.push({
          projectId: existing.projectId,
          issueId: existing.id,
          actorId: user.id,
          action: ActivityAction.ISSUE_UPDATED,
          metadata: { issueKey: existing.key },
        });
      }

      if (logs.length > 0) {
        await tx.activityLog.createMany({ data: logs });
      }

      // Schedule next recurring task if moved to a completed column
      const effectiveRecurrence =
        data.recurrence !== undefined ? data.recurrence : existing.recurrence;
      if (
        data.columnId &&
        nextColumnCompleted &&
        !existing.column.isCompleted &&
        (effectiveRecurrence === "DAILY" || effectiveRecurrence === "WEEKLY")
      ) {
        const startCol = await tx.workflowColumn.findFirst({
          where: { projectId: existing.projectId },
          orderBy: { position: "asc" },
          select: { id: true },
        });
        if (startCol) {
          const baseDate =
            data.dueDate !== undefined
              ? data.dueDate
                ? new Date(data.dueDate)
                : new Date()
              : existing.dueDate ?? new Date();
          const daysToAdd = effectiveRecurrence === "DAILY" ? 1 : 7;
          const nextDue = new Date(
            baseDate.getTime() + daysToAdd * 86_400_000
          );

          const updatedProj = await tx.project.update({
            where: { id: existing.projectId },
            data: { issueCounter: { increment: 1 } },
            select: { key: true, issueCounter: true },
          });
          const nextKey = `${updatedProj.key}-${updatedProj.issueCounter}`;

          const nextTask = await tx.issue.create({
            data: {
              projectId: existing.projectId,
              number: updatedProj.issueCounter,
              key: nextKey,
              title: data.title ?? existing.title,
              description:
                data.description !== undefined
                  ? data.description
                  : existing.description,
              columnId: startCol.id,
              priority: data.priority ?? existing.priority,
              typeId:
                data.typeId !== undefined ? data.typeId : existing.typeId,
              position: 100,
              sprintId:
                data.sprintId !== undefined ? data.sprintId : existing.sprintId,
              assigneeId:
                data.assigneeId !== undefined
                  ? data.assigneeId
                  : existing.assigneeId,
              reporterId: user.id,
              dueDate: nextDue,
              recurrence: effectiveRecurrence,
            },
            select: { id: true },
          });

          if (existing.subtasks.length > 0) {
            await tx.subtask.createMany({
              data: existing.subtasks.map((s) => ({
                taskId: nextTask.id,
                title: s.title,
                position: s.position,
                isCompleted: false,
              })),
            });
          }

          await tx.activityLog.create({
            data: {
              projectId: existing.projectId,
              issueId: nextTask.id,
              actorId: user.id,
              action: ActivityAction.ISSUE_CREATED,
              metadata: {
                issueKey: nextKey,
                note: "System scheduled next recurring task",
              },
            },
          });
        }
      }
    });

    revalidatePath(`/projects/${existing.projectId}`);
    revalidatePath(`/projects/${existing.projectId}/sprints`);
    revalidatePath(`/projects/${existing.projectId}/activity`);

    if (data.assigneeId && data.assigneeId !== existing.assigneeId) {
      await createNotification({
        userId: data.assigneeId,
        actorId: user.id,
        projectId: existing.projectId,
        type: "ASSIGNED",
        message: `${user.name} assigned you to ${existing.key}: ${data.title ?? existing.title}`,
        link: `/projects/${existing.projectId}/issues/${existing.id}`,
      });
    }

    return { success: true, data: { id: existing.id } };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function moveIssueStatus(
  input: MoveIssueStatusInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireUser();
    const data = moveIssueStatusSchema.parse(input);

    const existing = await db.issue.findUnique({
      where: { id: data.issueId },
      select: {
        id: true,
        key: true,
        title: true,
        description: true,
        projectId: true,
        columnId: true,
        column: { select: { name: true, isCompleted: true } },
        priority: true,
        typeId: true,
        sprintId: true,
        assigneeId: true,
        reporterId: true,
        dueDate: true,
        recurrence: true,
        position: true,
        subtasks: {
          orderBy: { position: "asc" },
          select: { title: true, position: true },
        },
      },
    });

    if (!existing) {
      throw new NotFoundError("Task not found.");
    }

    await requireProjectMembership(existing.projectId, user.id, Role.MEMBER);

    const targetColumn = await db.workflowColumn.findFirst({
      where: { id: data.columnId, projectId: existing.projectId },
      select: { id: true, name: true, isCompleted: true },
    });

    if (!targetColumn) {
      throw new NotFoundError("Target stage does not belong to this project.");
    }

    await db.$transaction(async (tx) => {
      let nextPosition = data.position;
      if (nextPosition === undefined) {
        const lastInColumn = await tx.issue.findFirst({
          where: { projectId: existing.projectId, columnId: targetColumn.id },
          orderBy: { position: "desc" },
          select: { position: true },
        });
        nextPosition = (lastInColumn?.position ?? 0) + 100;
      }

      await tx.issue.update({
        where: { id: existing.id },
        data: {
          columnId: targetColumn.id,
          position: nextPosition,
        },
      });

      if (existing.columnId !== targetColumn.id) {
        await tx.activityLog.create({
          data: {
            projectId: existing.projectId,
            issueId: existing.id,
            actorId: user.id,
            action: ActivityAction.STATUS_CHANGED,
            metadata: {
              issueKey: existing.key,
              from: existing.column.name,
              to: targetColumn.name,
            },
          },
        });
      }

      if (
        targetColumn.isCompleted &&
        !existing.column.isCompleted &&
        (existing.recurrence === "DAILY" || existing.recurrence === "WEEKLY")
      ) {
        const startCol = await tx.workflowColumn.findFirst({
          where: { projectId: existing.projectId },
          orderBy: { position: "asc" },
          select: { id: true },
        });
        if (startCol) {
          const baseDate = existing.dueDate ?? new Date();
          const daysToAdd = existing.recurrence === "DAILY" ? 1 : 7;
          const nextDue = new Date(
            baseDate.getTime() + daysToAdd * 86_400_000
          );

          const updatedProj = await tx.project.update({
            where: { id: existing.projectId },
            data: { issueCounter: { increment: 1 } },
            select: { key: true, issueCounter: true },
          });
          const nextKey = `${updatedProj.key}-${updatedProj.issueCounter}`;

          const nextTask = await tx.issue.create({
            data: {
              projectId: existing.projectId,
              number: updatedProj.issueCounter,
              key: nextKey,
              title: existing.title,
              description: existing.description,
              columnId: startCol.id,
              priority: existing.priority,
              typeId: existing.typeId,
              position: 100,
              sprintId: existing.sprintId,
              assigneeId: existing.assigneeId,
              reporterId: existing.reporterId,
              dueDate: nextDue,
              recurrence: existing.recurrence,
            },
            select: { id: true },
          });

          if (existing.subtasks.length > 0) {
            await tx.subtask.createMany({
              data: existing.subtasks.map((s) => ({
                taskId: nextTask.id,
                title: s.title,
                position: s.position,
                isCompleted: false,
              })),
            });
          }

          await tx.activityLog.create({
            data: {
              projectId: existing.projectId,
              issueId: nextTask.id,
              actorId: user.id,
              action: ActivityAction.ISSUE_CREATED,
              metadata: {
                issueKey: nextKey,
                note: "System scheduled next recurring task",
              },
            },
          });
        }
      }
    });

    revalidatePath(`/projects/${existing.projectId}`);
    revalidatePath(`/projects/${existing.projectId}/activity`);

    return { success: true, data: { id: existing.id } };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteIssue(
  input: DeleteIssueInput
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = deleteIssueSchema.parse(input);

    const existing = await db.issue.findUnique({
      where: { id: data.issueId },
      select: {
        id: true,
        key: true,
        title: true,
        projectId: true,
        reporterId: true,
      },
    });

    if (!existing) {
      throw new NotFoundError("Task not found.");
    }

    const role = await requireProjectMembership(
      existing.projectId,
      user.id,
      Role.MEMBER
    );

    if (!canDeleteIssue(role, existing.reporterId, user.id)) {
      throw new AuthorizationError(
        "Only project admins or the task reporter can delete this task."
      );
    }

    await db.$transaction(async (tx) => {
      await tx.activityLog.create({
        data: {
          projectId: existing.projectId,
          actorId: user.id,
          action: ActivityAction.ISSUE_DELETED,
          metadata: { issueKey: existing.key, title: existing.title },
        },
      });

      await tx.issue.delete({ where: { id: existing.id } });
    });

    revalidatePath(`/projects/${existing.projectId}`);
    revalidatePath(`/projects/${existing.projectId}/sprints`);
    revalidatePath(`/projects/${existing.projectId}/activity`);

    return { success: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function fetchTaskDetail(
  issueId: string
): Promise<ActionResult<IssueDetail>> {
  try {
    const user = await requireUser();
    const detail = await getIssueDetail(issueId, user.id);
    if (!detail) {
      throw new NotFoundError("Task not found.");
    }
    return { success: true, data: detail };
  } catch (error) {
    return handleActionError(error);
  }
}
