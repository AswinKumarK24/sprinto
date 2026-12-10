import { db } from "@/lib/db";
import { requireProjectMembership } from "@/lib/permissions";
import type { ActivityLogItem } from "@/types";

export async function getProjectActivity(
  projectId: string,
  userId: string,
  limit = 50
): Promise<ActivityLogItem[]> {
  await requireProjectMembership(projectId, userId);

  const logs = await db.activityLog.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      actor: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
      issue: {
        select: { id: true, key: true, title: true },
      },
    },
  });

  return logs.map((log) => ({
    id: log.id,
    action: log.action,
    metadata:
      log.metadata && typeof log.metadata === "object" && !Array.isArray(log.metadata)
        ? (log.metadata as Record<string, unknown>)
        : null,
    createdAt: log.createdAt.toISOString(),
    actor: log.actor,
    issue: log.issue,
  }));
}
