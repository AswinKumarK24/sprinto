"use server";

import { revalidatePath } from "next/cache";
import { ActivityAction, Role, SprintStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import {
  ConflictError,
  NotFoundError,
  requireProjectMembership,
} from "@/lib/permissions";
import { handleActionError } from "@/lib/action-utils";
import {
  completeSprintSchema,
  createSprintSchema,
  startSprintSchema,
  type CompleteSprintInput,
  type CreateSprintInput,
  type StartSprintInput,
} from "@/lib/validations";
import type { ActionResult } from "@/types";

export async function createSprint(
  input: CreateSprintInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireUser();
    const data = createSprintSchema.parse(input);

    await requireProjectMembership(data.projectId, user.id, Role.ADMIN);

    const sprint = await db.$transaction(async (tx) => {
      const created = await tx.sprint.create({
        data: {
          projectId: data.projectId,
          name: data.name,
          goal: data.goal ?? null,
          startDate: data.startDate ?? null,
          endDate: data.endDate ?? null,
          status: SprintStatus.PLANNED,
        },
        select: { id: true, name: true },
      });

      await tx.activityLog.create({
        data: {
          projectId: data.projectId,
          actorId: user.id,
          action: ActivityAction.SPRINT_CREATED,
          metadata: { sprintName: created.name },
        },
      });

      return created;
    });

    revalidatePath(`/projects/${data.projectId}`);
    revalidatePath(`/projects/${data.projectId}/sprints`);
    revalidatePath(`/projects/${data.projectId}/activity`);

    return { success: true, data: { id: sprint.id } };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function startSprint(
  input: StartSprintInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireUser();
    const data = startSprintSchema.parse(input);

    const sprint = await db.sprint.findUnique({
      where: { id: data.sprintId },
      select: { id: true, name: true, projectId: true, status: true },
    });

    if (!sprint) {
      throw new NotFoundError("Sprint not found.");
    }

    await requireProjectMembership(sprint.projectId, user.id, Role.ADMIN);

    if (sprint.status !== SprintStatus.PLANNED) {
      throw new ConflictError("Only planned sprints can be started.");
    }

    const activeSprint = await db.sprint.findFirst({
      where: {
        projectId: sprint.projectId,
        status: SprintStatus.ACTIVE,
      },
      select: { id: true, name: true },
    });

    if (activeSprint) {
      throw new ConflictError(
        `Complete active sprint "${activeSprint.name}" before starting another.`
      );
    }

    const now = new Date();
    const twoWeeksLater = new Date(now.getTime() + 14 * 86_400_000);

    await db.$transaction(async (tx) => {
      await tx.sprint.update({
        where: { id: sprint.id },
        data: {
          status: SprintStatus.ACTIVE,
          startDate: data.startDate ?? now,
          endDate: data.endDate ?? twoWeeksLater,
        },
      });

      await tx.activityLog.create({
        data: {
          projectId: sprint.projectId,
          actorId: user.id,
          action: ActivityAction.SPRINT_STARTED,
          metadata: { sprintName: sprint.name },
        },
      });

      // Spawn copies of PER_PHASE recurring tasks into the newly started Phase
      const firstColumn = await tx.workflowColumn.findFirst({
        where: { projectId: sprint.projectId },
        orderBy: { position: "asc" },
        select: { id: true },
      });

      if (firstColumn) {
        const perPhaseTasks = await tx.issue.findMany({
          where: {
            projectId: sprint.projectId,
            recurrence: "PER_PHASE",
            NOT: { sprintId: sprint.id },
          },
          include: {
            subtasks: {
              orderBy: { position: "asc" },
              select: { title: true, position: true },
            },
          },
          orderBy: { createdAt: "desc" },
        });

        // Deduplicate by title so we don't spawn multiple copies of older iterations
        const seenTitles = new Set<string>();
        for (const templateTask of perPhaseTasks) {
          if (seenTitles.has(templateTask.title)) continue;
          seenTitles.add(templateTask.title);

          const updatedProj = await tx.project.update({
            where: { id: sprint.projectId },
            data: { issueCounter: { increment: 1 } },
            select: { key: true, issueCounter: true },
          });
          const nextKey = `${updatedProj.key}-${updatedProj.issueCounter}`;

          const spawned = await tx.issue.create({
            data: {
              projectId: sprint.projectId,
              number: updatedProj.issueCounter,
              key: nextKey,
              title: templateTask.title,
              description: templateTask.description,
              columnId: firstColumn.id,
              priority: templateTask.priority,
              typeId: templateTask.typeId,
              position: 100,
              sprintId: sprint.id,
              reporterId: templateTask.reporterId,
              assigneeId: templateTask.assigneeId,
              recurrence: "PER_PHASE",
            },
            select: { id: true },
          });

          if (templateTask.subtasks.length > 0) {
            await tx.subtask.createMany({
              data: templateTask.subtasks.map((s) => ({
                taskId: spawned.id,
                title: s.title,
                position: s.position,
                isCompleted: false,
              })),
            });
          }

          await tx.activityLog.create({
            data: {
              projectId: sprint.projectId,
              issueId: spawned.id,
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

    revalidatePath(`/projects/${sprint.projectId}`);
    revalidatePath(`/projects/${sprint.projectId}/sprints`);
    revalidatePath(`/projects/${sprint.projectId}/activity`);

    return { success: true, data: { id: sprint.id } };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function completeSprint(
  input: CompleteSprintInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireUser();
    const data = completeSprintSchema.parse(input);

    const sprint = await db.sprint.findUnique({
      where: { id: data.sprintId },
      select: { id: true, name: true, projectId: true, status: true },
    });

    if (!sprint) {
      throw new NotFoundError("Sprint not found.");
    }

    await requireProjectMembership(sprint.projectId, user.id, Role.ADMIN);

    if (sprint.status !== SprintStatus.ACTIVE) {
      throw new ConflictError("Only active sprints can be completed.");
    }

    await db.$transaction(async (tx) => {
      await tx.sprint.update({
        where: { id: sprint.id },
        data: {
          status: SprintStatus.COMPLETED,
          endDate: new Date(),
        },
      });

      if (data.moveUnfinishedToBacklog) {
        const firstColumn = await tx.workflowColumn.findFirst({
          where: { projectId: sprint.projectId, isCompleted: false },
          orderBy: { position: "asc" },
          select: { id: true },
        });

        await tx.issue.updateMany({
          where: {
            sprintId: sprint.id,
            column: { isCompleted: false },
          },
          data: {
            sprintId: null,
            ...(firstColumn ? { columnId: firstColumn.id } : {}),
          },
        });
      }

      await tx.activityLog.create({
        data: {
          projectId: sprint.projectId,
          actorId: user.id,
          action: ActivityAction.SPRINT_COMPLETED,
          metadata: {
            sprintName: sprint.name,
            movedUnfinishedToBacklog: data.moveUnfinishedToBacklog,
          },
        },
      });
    });

    revalidatePath(`/projects/${sprint.projectId}`);
    revalidatePath(`/projects/${sprint.projectId}/sprints`);
    revalidatePath(`/projects/${sprint.projectId}/activity`);

    return { success: true, data: { id: sprint.id } };
  } catch (error) {
    return handleActionError(error);
  }
}
