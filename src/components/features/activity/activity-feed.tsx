"use client";

import * as React from "react";
import type { ActivityAction, Role } from "@prisma/client";
import { TaskDetailDrawer } from "@/components/features/issues/task-detail-drawer";
import { UserAvatar } from "@/components/ui/user-avatar";
import { formatRelativeTime } from "@/lib/utils";
import type {
  ActivityLogItem,
  SprintSummary,
  UserSummary,
  WorkItemTypeSummary,
  WorkflowColumnSummary,
} from "@/types";

interface ActivityFeedProps {
  logs: ActivityLogItem[];
  columns: WorkflowColumnSummary[];
  itemTypes: WorkItemTypeSummary[];
  sprints: SprintSummary[];
  members: UserSummary[];
  canEdit: boolean;
  userRole: Role;
}

function formatActivityAction(
  action: ActivityAction,
  metadata: Record<string, unknown> | null
): string {
  switch (action) {
    case "ISSUE_CREATED":
      return "created Task";
    case "ISSUE_UPDATED":
      return "updated Task";
    case "ISSUE_DELETED":
      return "deleted Task";
    case "STATUS_CHANGED": {
      const to = metadata?.to as string | undefined;
      return to ? "moved" : "changed stage on";
    }
    case "PRIORITY_CHANGED":
      return "changed priority on";
    case "ASSIGNEE_CHANGED":
      return "updated assignee on";
    case "SPRINT_CHANGED":
      return "updated phase on";
    case "COMMENT_ADDED":
      return "commented on";
    case "SPRINT_CREATED":
      return "created a phase";
    case "SPRINT_STARTED":
      return "started a phase";
    case "SPRINT_COMPLETED":
      return "completed a phase";
    case "MEMBER_JOINED":
      return "joined the project";
  }
}

export function ActivityFeed({
  logs,
  columns,
  itemTypes,
  sprints,
  members,
  canEdit,
  userRole,
}: ActivityFeedProps) {
  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(
    null
  );

  if (logs.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-stone-300 bg-white/90 p-10 text-center text-sm text-stone-500 backdrop-blur-md dark:border-stone-800/80 dark:bg-[#141210]/80 dark:text-[#A8A29E]">
        No activity recorded yet.
      </div>
    );
  }

  return (
    <>
      <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white/90 backdrop-blur-xl dark:divide-stone-800/80 dark:border-stone-800/80 dark:bg-[#141210]/75">
        {logs.map((log) => {
          const statusLabel =
            log.action === "STATUS_CHANGED"
              ? (log.metadata?.to as string | undefined)
              : undefined;

          return (
            <li
              key={log.id}
              className="flex items-start justify-between gap-4 px-5 py-3.5 text-sm"
            >
              <div className="flex items-start gap-3">
                <UserAvatar
                  name={log.actor.name}
                  email={log.actor.email}
                  size="xs"
                  className="mt-0.5"
                />
                <div>
                  <p className="text-stone-800 dark:text-[#FAFAF9]">
                    <span className="font-medium">{log.actor.name}</span>{" "}
                    <span className="text-stone-500 dark:text-[#A8A29E]">
                      {formatActivityAction(log.action, log.metadata)}
                    </span>{" "}
                    {log.issue && (
                      <button
                        type="button"
                        onClick={() => setSelectedTaskId(log.issue!.id)}
                        className="font-mono text-xs font-semibold text-amber-600 hover:underline dark:text-amber-400"
                      >
                        {log.issue.key}
                      </button>
                    )}
                    {statusLabel && (
                      <span className="text-stone-500 dark:text-[#A8A29E]">
                        {" "}
                        to{" "}
                        <span className="font-medium text-stone-700 dark:text-stone-200">
                          {statusLabel}
                        </span>
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-xs text-stone-400 dark:text-[#A8A29E]">
                {formatRelativeTime(log.createdAt)}
              </span>
            </li>
          );
        })}
      </ul>

      <TaskDetailDrawer
        taskId={selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
        columns={columns}
        itemTypes={itemTypes}
        sprints={sprints}
        members={members}
        canEdit={canEdit}
        canDelete={userRole === "ADMIN"}
      />
    </>
  );
}
