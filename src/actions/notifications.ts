"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { handleActionError } from "@/lib/action-utils";
import type { ActionResult } from "@/types";

export async function createNotification(input: {
  userId: string;
  actorId?: string | null;
  projectId?: string | null;
  type: string;
  message: string;
  link: string;
}) {
  if (!input.userId || (input.actorId && input.actorId === input.userId)) {
    return;
  }

  await db.notification.create({
    data: {
      userId: input.userId,
      actorId: input.actorId ?? null,
      projectId: input.projectId ?? null,
      type: input.type,
      message: input.message,
      link: input.link,
    },
  });
}

export async function markNotificationRead(
  notificationId: string
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    await db.notification.updateMany({
      where: { id: notificationId, userId: user.id },
      data: { isRead: true },
    });
    revalidatePath("/");
    return { success: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function markAllNotificationsRead(): Promise<ActionResult> {
  try {
    const user = await requireUser();
    await db.notification.updateMany({
      where: { userId: user.id, isRead: false },
      data: { isRead: true },
    });
    revalidatePath("/");
    return { success: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}
