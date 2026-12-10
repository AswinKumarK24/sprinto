"use server";

import { revalidatePath } from "next/cache";
import { ActivityAction, Role } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import {
  AuthorizationError,
  NotFoundError,
  canDeleteComment,
  requireProjectMembership,
} from "@/lib/permissions";
import { handleActionError } from "@/lib/action-utils";
import { createNotification } from "@/actions/notifications";
import { createCommentSchema, type CreateCommentInput } from "@/lib/validations";
import type { ActionResult, CommentItem } from "@/types";

export async function addComment(
  input: CreateCommentInput
): Promise<ActionResult<CommentItem>> {
  try {
    const user = await requireUser();
    const data = createCommentSchema.parse(input);

    const issue = await db.issue.findUnique({
      where: { id: data.issueId },
      select: { id: true, key: true, projectId: true },
    });

    if (!issue) {
      throw new NotFoundError("Issue not found.");
    }

    await requireProjectMembership(issue.projectId, user.id, Role.MEMBER);

    const comment = await db.$transaction(async (tx) => {
      const created = await tx.comment.create({
        data: {
          issueId: issue.id,
          authorId: user.id,
          body: data.body,
        },
        include: {
          author: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
        },
      });

      await tx.activityLog.create({
        data: {
          projectId: issue.projectId,
          issueId: issue.id,
          actorId: user.id,
          action: ActivityAction.COMMENT_ADDED,
          metadata: { issueKey: issue.key },
        },
      });

      return created;
    });

    revalidatePath(`/projects/${issue.projectId}`);
    revalidatePath(`/projects/${issue.projectId}/activity`);

    // Notify @mentioned project members (skipping self)
    const mentionMatches = data.body.match(/@([a-zA-Z0-9._-]+)/g);
    if (mentionMatches && mentionMatches.length > 0) {
      const tokens = new Set(
        mentionMatches.map((m) => m.slice(1).toLowerCase())
      );
      const members = await db.projectMember.findMany({
        where: { projectId: issue.projectId },
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      });
      await Promise.all(
        members
          .filter((pm) => {
            if (pm.user.id === user.id) return false;
            const nameSlug = pm.user.name.toLowerCase().replace(/\s+/g, "");
            const firstName = (pm.user.name.split(/\s+/)[0] ?? "").toLowerCase();
            const emailPrefix = (pm.user.email.split("@")[0] ?? "").toLowerCase();
            return (
              tokens.has(nameSlug) ||
              tokens.has(firstName) ||
              tokens.has(emailPrefix) ||
              tokens.has(pm.user.email.toLowerCase())
            );
          })
          .map((pm) =>
            createNotification({
              userId: pm.user.id,
              actorId: user.id,
              projectId: issue.projectId,
              type: "MENTION",
              message: `${user.name} mentioned you in ${issue.key}`,
              link: `/projects/${issue.projectId}/issues/${issue.id}`,
            })
          )
      );
    }

    return {
      success: true,
      data: {
        id: comment.id,
        body: comment.body,
        createdAt: comment.createdAt.toISOString(),
        updatedAt: comment.updatedAt.toISOString(),
        author: comment.author,
      },
    };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteComment(
  commentId: string
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    if (!commentId) {
      throw new NotFoundError("Comment not found.");
    }

    const comment = await db.comment.findUnique({
      where: { id: commentId },
      select: {
        id: true,
        authorId: true,
        issue: { select: { projectId: true } },
      },
    });

    if (!comment) {
      throw new NotFoundError("Comment not found.");
    }

    const role = await requireProjectMembership(
      comment.issue.projectId,
      user.id,
      Role.MEMBER
    );

    if (!canDeleteComment(role, comment.authorId, user.id)) {
      throw new AuthorizationError(
        "Only project admins or the comment author can delete this comment."
      );
    }

    await db.comment.delete({ where: { id: comment.id } });

    revalidatePath(`/projects/${comment.issue.projectId}`);
    return { success: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}
