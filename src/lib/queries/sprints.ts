import { db } from "@/lib/db";
import { requireProjectMembership } from "@/lib/permissions";
import type { SprintSummary } from "@/types";

export async function getProjectSprints(
  projectId: string,
  userId: string
): Promise<SprintSummary[]> {
  await requireProjectMembership(projectId, userId);

  const sprints = await db.sprint.findMany({
    where: { projectId },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: {
      issues: {
        select: {
          column: {
            select: { isCompleted: true },
          },
        },
      },
    },
  });

  return sprints.map((sprint) => ({
    id: sprint.id,
    name: sprint.name,
    goal: sprint.goal,
    status: sprint.status,
    startDate: sprint.startDate?.toISOString() ?? null,
    endDate: sprint.endDate?.toISOString() ?? null,
    issueCount: sprint.issues.length,
    doneCount: sprint.issues.filter((i) => i.column.isCompleted).length,
  }));
}
