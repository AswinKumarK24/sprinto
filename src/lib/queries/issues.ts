import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireProjectMembership } from "@/lib/permissions";
import {
  issueFilterSchema,
  type IssueFilterInput,
} from "@/lib/validations";
import type {
  ActivityLogItem,
  IssueDetail,
  IssueListItem,
  PaginatedResult,
} from "@/types";

export function parseIssueFilters(
  rawSearchParams: Record<string, string | string[] | undefined>
): IssueFilterInput {
  const pick = (key: string): string | undefined => {
    const val = rawSearchParams[key];
    return Array.isArray(val) ? val[0] : val;
  };

  const defaults = issueFilterSchema.parse({});

  return {
    q: issueFilterSchema.shape.q.catch(defaults.q).parse(pick("q")),
    columnId: issueFilterSchema.shape.columnId
      .catch(undefined)
      .parse(pick("columnId")),
    priority: issueFilterSchema.shape.priority
      .catch(undefined)
      .parse(pick("priority")),
    typeId: issueFilterSchema.shape.typeId
      .catch(undefined)
      .parse(pick("typeId")),
    sprintId: issueFilterSchema.shape.sprintId
      .catch(undefined)
      .parse(pick("sprintId")),
    assigneeId: issueFilterSchema.shape.assigneeId
      .catch(undefined)
      .parse(pick("assigneeId")),
    view: issueFilterSchema.shape.view.catch(defaults.view).parse(pick("view")),
    sort: issueFilterSchema.shape.sort.catch(defaults.sort).parse(pick("sort")),
    order: issueFilterSchema.shape.order
      .catch(defaults.order)
      .parse(pick("order")),
    page: issueFilterSchema.shape.page.catch(defaults.page).parse(pick("page")),
    pageSize: issueFilterSchema.shape.pageSize
      .catch(defaults.pageSize)
      .parse(pick("pageSize")),
  };
}

export async function getProjectIssues(
  projectId: string,
  userId: string,
  filters: IssueFilterInput
): Promise<PaginatedResult<IssueListItem>> {
  await requireProjectMembership(projectId, userId);

  const where: Prisma.IssueWhereInput = {
    projectId,
  };

  if (filters.q) {
    where.OR = [
      { title: { contains: filters.q } },
      { key: { contains: filters.q } },
      { description: { contains: filters.q } },
    ];
  }

  if (filters.columnId) {
    where.columnId = filters.columnId;
  }

  if (filters.priority) {
    where.priority = filters.priority;
  }

  if (filters.typeId) {
    where.typeId = filters.typeId;
  }

  if (filters.sprintId) {
    where.sprintId =
      filters.sprintId === "backlog" ? null : filters.sprintId;
  }

  if (filters.assigneeId) {
    where.assigneeId =
      filters.assigneeId === "unassigned" ? null : filters.assigneeId;
  }

  const orderBy: Prisma.IssueOrderByWithRelationInput[] = [
    { [filters.sort]: filters.order },
    { createdAt: "desc" },
  ];

  // Kanban and Calendar need all matching tasks across columns/dates; List view paginates
  const isFullFetch = filters.view === "kanban" || filters.view === "calendar";
  const skip = isFullFetch ? 0 : (filters.page - 1) * filters.pageSize;
  const take = isFullFetch ? 200 : filters.pageSize;

  const [total, rows] = await Promise.all([
    db.issue.count({ where }),
    db.issue.findMany({
      where,
      orderBy,
      skip,
      take,
      select: {
        id: true,
        key: true,
        number: true,
        title: true,
        columnId: true,
        priority: true,
        typeId: true,
        position: true,
        projectId: true,
        sprintId: true,
        dueDate: true,
        recurrence: true,
        createdAt: true,
        updatedAt: true,
        column: {
          select: { id: true, name: true, color: true, isCompleted: true },
        },
        type: {
          select: { id: true, name: true, color: true },
        },
        sprint: { select: { id: true, name: true } },
        reporter: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
        assignee: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
        subtasks: {
          select: { isCompleted: true },
        },
        blockedBy: {
          select: {
            blockingTask: {
              select: {
                column: { select: { isCompleted: true } },
              },
            },
          },
        },
        _count: { select: { comments: true } },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / filters.pageSize));
  const safePage = Math.min(Math.max(1, filters.page), totalPages);

  const items: IssueListItem[] = rows.map((row) => {
    const subtaskTotal = row.subtasks.length;
    const subtaskCompleted = row.subtasks.filter((s) => s.isCompleted).length;
    const blockedByCount = row.blockedBy.length;
    const incompleteBlockerCount = row.blockedBy.filter(
      (b) => !b.blockingTask.column.isCompleted
    ).length;

    return {
      id: row.id,
      key: row.key,
      number: row.number,
      title: row.title,
      description: null,
      columnId: row.columnId,
      column: row.column,
      priority: row.priority,
      typeId: row.typeId,
      type: row.type,
      position: row.position,
      projectId: row.projectId,
      sprintId: row.sprintId,
      sprintName: row.sprint?.name ?? null,
      dueDate: row.dueDate ? row.dueDate.toISOString() : null,
      recurrence: row.recurrence,
      reporter: row.reporter,
      assignee: row.assignee,
      commentCount: row._count.comments,
      subtaskTotal,
      subtaskCompleted,
      blockedByCount,
      incompleteBlockerCount,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });

  return {
    items,
    total,
    page: safePage,
    pageSize: filters.pageSize,
    totalPages,
  };
}

export async function getIssueDetail(
  issueId: string,
  userId: string
): Promise<IssueDetail | null> {
  const issue = await db.issue.findUnique({
    where: { id: issueId },
    include: {
      column: {
        select: { id: true, name: true, color: true, isCompleted: true },
      },
      type: {
        select: { id: true, name: true, color: true },
      },
      sprint: { select: { id: true, name: true } },
      reporter: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
      assignee: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        include: {
          author: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
        },
      },
      activityLogs: {
        orderBy: { createdAt: "desc" },
        take: 30,
        include: {
          actor: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
        },
      },
      subtasks: {
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      },
      blockedBy: {
        include: {
          blockingTask: {
            select: {
              id: true,
              key: true,
              title: true,
              column: { select: { name: true, isCompleted: true } },
            },
          },
        },
      },
      attachments: {
        orderBy: { createdAt: "desc" },
        include: {
          uploadedBy: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
        },
      },
      _count: { select: { comments: true } },
    },
  });

  if (!issue) {
    return null;
  }

  await requireProjectMembership(issue.projectId, userId);

  const activityLogs: ActivityLogItem[] = issue.activityLogs.map((log) => ({
    id: log.id,
    action: log.action,
    metadata:
      log.metadata && typeof log.metadata === "object" && !Array.isArray(log.metadata)
        ? (log.metadata as Record<string, unknown>)
        : null,
    createdAt: log.createdAt.toISOString(),
    actor: log.actor,
    issue: {
      id: issue.id,
      key: issue.key,
      title: issue.title,
    },
  }));

  return {
    id: issue.id,
    key: issue.key,
    number: issue.number,
    title: issue.title,
    description: issue.description,
    columnId: issue.columnId,
    column: issue.column,
    priority: issue.priority,
    typeId: issue.typeId,
    type: issue.type,
    position: issue.position,
    projectId: issue.projectId,
    sprintId: issue.sprintId,
    sprintName: issue.sprint?.name ?? null,
    dueDate: issue.dueDate ? issue.dueDate.toISOString() : null,
    recurrence: issue.recurrence,
    reporter: issue.reporter,
    assignee: issue.assignee,
    commentCount: issue._count.comments,
    subtaskTotal: issue.subtasks.length,
    subtaskCompleted: issue.subtasks.filter((s) => s.isCompleted).length,
    blockedByCount: issue.blockedBy.length,
    incompleteBlockerCount: issue.blockedBy.filter(
      (b) => !b.blockingTask.column.isCompleted
    ).length,
    createdAt: issue.createdAt.toISOString(),
    updatedAt: issue.updatedAt.toISOString(),
    comments: issue.comments.map((c) => ({
      id: c.id,
      body: c.body,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
      author: c.author,
    })),
    activityLogs,
    subtasks: issue.subtasks.map((s) => ({
      id: s.id,
      taskId: s.taskId,
      title: s.title,
      isCompleted: s.isCompleted,
      position: s.position,
      createdAt: s.createdAt.toISOString(),
    })),
    blockedBy: issue.blockedBy.map((b) => ({
      id: b.id,
      taskId: b.blockingTask.id,
      key: b.blockingTask.key,
      title: b.blockingTask.title,
      isCompleted: b.blockingTask.column.isCompleted,
      columnName: b.blockingTask.column.name,
    })),
    attachments: issue.attachments.map((a) => ({
      id: a.id,
      taskId: a.taskId,
      type: a.type === "FILE" ? "FILE" : "LINK",
      title: a.title,
      url: a.url,
      fileSize: a.fileSize,
      createdAt: a.createdAt.toISOString(),
      uploadedBy: a.uploadedBy,
    })),
  };
}
