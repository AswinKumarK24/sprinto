import { db } from "@/lib/db";
import type { NotificationItem, UserSummary } from "@/types";

export async function getUserNotifications(
  userId: string,
  limit = 20
): Promise<{ items: NotificationItem[]; unreadCount: number }> {
  if (!userId) return { items: [], unreadCount: 0 };

  const [rows, unreadCount] = await Promise.all([
    db.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
    }),
    db.notification.count({
      where: { userId, isRead: false },
    }),
  ]);

  const actorIds = Array.from(
    new Set(rows.map((r) => r.actorId).filter((id): id is string => Boolean(id)))
  );

  const actors =
    actorIds.length > 0
      ? await db.user.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, name: true, email: true, avatarUrl: true },
        })
      : [];

  const actorMap = new Map<string, UserSummary>(
    actors.map((a) => [a.id, a])
  );

  return {
    items: rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      actorId: r.actorId,
      projectId: r.projectId,
      type: r.type,
      message: r.message,
      link: r.link,
      isRead: r.isRead,
      createdAt: r.createdAt.toISOString(),
      actor: r.actorId ? (actorMap.get(r.actorId) ?? null) : null,
    })),
    unreadCount,
  };
}
