import { SprintStatus, type Role } from "@prisma/client";
import { db } from "@/lib/db";
import { requireProjectMembership } from "@/lib/permissions";
import type {
  ProjectCardSummary,
  ProjectMemberSummary,
  ProjectSummary,
  UserSummary,
  WorkItemTypeSummary,
  WorkflowColumnSummary,
} from "@/types";

export async function getUserProjects(
  userId: string
): Promise<ProjectSummary[]> {
  if (!userId || typeof userId !== "string" || userId.trim() === "") {
    return [];
  }

  const memberships = await db.projectMember.findMany({
    where: { userId },
    select: {
      role: true,
      project: {
        select: {
          id: true,
          key: true,
          name: true,
          description: true,
          template: true,
          inviteCode: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return memberships.map((m) => ({
    id: m.project.id,
    key: m.project.key,
    name: m.project.name,
    description: m.project.description,
    template: m.project.template,
    inviteCode: m.project.inviteCode,
    role: m.role,
  }));
}

export async function getUserProjectsDirectory(
  userId: string
): Promise<ProjectCardSummary[]> {
  if (!userId || typeof userId !== "string" || userId.trim() === "") {
    return [];
  }

  const memberships = await db.projectMember.findMany({
    where: { userId },
    include: {
      project: {
        select: {
          id: true,
          key: true,
          name: true,
          description: true,
          template: true,
          inviteCode: true,
          sprints: {
            where: { status: SprintStatus.ACTIVE },
            select: { name: true },
            take: 1,
          },
          issues: {
            select: {
              column: {
                select: { isCompleted: true },
              },
            },
          },
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  avatarUrl: true,
                },
              },
            },
            orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return memberships.map((m) => {
    const completedIssueCount = m.project.issues.filter(
      (i) => i.column.isCompleted
    ).length;
    const openIssueCount = m.project.issues.length - completedIssueCount;

    return {
      id: m.project.id,
      key: m.project.key,
      name: m.project.name,
      description: m.project.description,
      template: m.project.template,
      inviteCode: m.project.inviteCode,
      role: m.role,
      activeSprintName: m.project.sprints[0]?.name ?? null,
      openIssueCount,
      completedIssueCount,
      members: m.project.members.map((pm) => ({
        ...pm.user,
        role: pm.role,
        joinedAt: pm.joinedAt.toISOString(),
      })),
    };
  });
}

export async function getProjectContext(
  projectId: string,
  userId: string
): Promise<{
  project: ProjectSummary;
  members: ProjectMemberSummary[];
  columns: WorkflowColumnSummary[];
  itemTypes: WorkItemTypeSummary[];
} | null> {
  const membership = await db.projectMember.findUnique({
    where: {
      projectId_userId: { projectId, userId },
    },
    include: {
      project: {
        select: {
          id: true,
          key: true,
          name: true,
          description: true,
          template: true,
          inviteCode: true,
        },
      },
    },
  });

  if (!membership) {
    return null;
  }

  const [members, columns, itemTypes] = await Promise.all([
    db.projectMember.findMany({
      where: { projectId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
    }),
    db.workflowColumn.findMany({
      where: { projectId },
      orderBy: { position: "asc" },
      include: {
        _count: { select: { tasks: true } },
      },
    }),
    db.workItemType.findMany({
      where: { projectId },
      orderBy: { name: "asc" },
    }),
  ]);

  return {
    project: {
      id: membership.project.id,
      key: membership.project.key,
      name: membership.project.name,
      description: membership.project.description,
      template: membership.project.template,
      inviteCode: membership.project.inviteCode,
      role: membership.role,
    },
    members: members.map((m) => ({
      ...m.user,
      role: m.role,
      joinedAt: m.joinedAt.toISOString(),
    })),
    columns: columns.map((c) => ({
      id: c.id,
      projectId: c.projectId,
      name: c.name,
      color: c.color,
      position: c.position,
      isCompleted: c.isCompleted,
      taskCount: c._count.tasks,
    })),
    itemTypes: itemTypes.map((t) => ({
      id: t.id,
      projectId: t.projectId,
      name: t.name,
      color: t.color,
    })),
  };
}

export async function getProjectMembers(
  projectId: string,
  userId: string
): Promise<Array<UserSummary & { role: Role }>> {
  await requireProjectMembership(projectId, userId);

  const members = await db.projectMember.findMany({
    where: { projectId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true,
        },
      },
    },
    orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
  });

  return members.map((m) => ({
    ...m.user,
    role: m.role,
  }));
}
