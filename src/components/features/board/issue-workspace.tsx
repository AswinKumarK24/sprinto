"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Inbox,
  MessageSquare,
  MoreHorizontal,
  Repeat,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { Role } from "@prisma/client";
import { deleteIssue, moveIssueStatus } from "@/actions/issue";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PriorityGlyph } from "@/components/ui/custom-icons";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { CreateIssueDialog } from "@/components/features/issues/create-issue-dialog";
import { TaskDetailDrawer } from "@/components/features/issues/task-detail-drawer";
import {
  cn,
  formatRelativeTime,
  ISSUE_PRIORITY_META,
} from "@/lib/utils";
import type {
  IssueListItem,
  SprintSummary,
  UserSummary,
  WorkItemTypeSummary,
  WorkflowColumnSummary,
} from "@/types";

interface IssueWorkspaceProps {
  projectId: string;
  columns: WorkflowColumnSummary[];
  itemTypes?: WorkItemTypeSummary[];
  sprints?: SprintSummary[];
  members?: UserSummary[];
  issues: IssueListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  view: "kanban" | "list" | "calendar";
  hasActiveFilters: boolean;
  canEdit: boolean;
  canCreate?: boolean;
  userRole: Role;
  currentUserId: string;
}

type OptimisticAction =
  | { type: "move"; issueId: string; columnId: string }
  | { type: "delete"; issueId: string };

const AVATAR_COLORS = [
  "bg-indigo-500/20 text-indigo-700 ring-indigo-500/30 dark:text-indigo-300",
  "bg-emerald-500/20 text-emerald-700 ring-emerald-500/30 dark:text-emerald-300",
  "bg-sky-500/20 text-sky-700 ring-sky-500/30 dark:text-sky-300",
  "bg-amber-500/20 text-amber-700 ring-amber-500/30 dark:text-amber-300",
  "bg-rose-500/20 text-rose-700 ring-rose-500/30 dark:text-rose-300",
];

function getDueDateMeta(
  dueDateIso: string | null,
  isCompleted: boolean
): { label: string; className: string } | null {
  if (!dueDateIso) return null;
  const due = new Date(dueDateIso);
  const now = new Date();
  const label = due.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

  if (isCompleted) {
    return {
      label,
      className:
        "border-stone-200 bg-stone-100 text-stone-500 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400",
    };
  }

  const diffMs = due.getTime() - now.getTime();
  if (diffMs < 0) {
    return {
      label,
      className:
        "border-red-500/30 bg-red-500/15 text-red-700 dark:text-red-300",
    };
  }
  if (diffMs <= 24 * 60 * 60 * 1000) {
    return {
      label,
      className:
        "border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-300",
    };
  }
  return {
    label,
    className:
      "border-stone-200 bg-stone-100 text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300",
  };
}

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length] ?? AVATAR_COLORS[0]!;
}

interface CardQuickMenuProps {
  issue: IssueListItem;
  columns: WorkflowColumnSummary[];
  projectId: string;
  canEdit: boolean;
  canDelete: boolean;
  onMoveColumn: (issueId: string, columnId: string) => void;
  onDelete: (issue: IssueListItem) => void;
}

function CardQuickMenu({
  issue,
  columns,
  projectId,
  canEdit,
  canDelete,
  onMoveColumn,
  onDelete,
}: CardQuickMenuProps) {
  const [open, setOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        aria-label={`Quick actions for ${issue.key}`}
        aria-expanded={open}
        className={cn(
          "flex h-6 w-6 items-center justify-center rounded-md text-slate-400 transition-all hover:bg-slate-100 hover:text-slate-700 dark:text-zinc-500 dark:hover:bg-white/[0.08] dark:hover:text-zinc-200",
          open ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
        )}
      >
        <MoreHorizontal className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div
          className="absolute right-0 z-30 mt-1 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-white/[0.08] dark:bg-[#111114]"
          onClick={(e) => e.stopPropagation()}
        >
          <Link
            href={`/projects/${projectId}/issues/${issue.id}`}
            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100 dark:text-zinc-200 dark:hover:bg-white/[0.06]"
          >
            <ExternalLink className="h-3 w-3" />
            Open details
          </Link>

          {canEdit && (
            <>
              <div className="my-1 border-t border-slate-100 dark:border-white/[0.06]" />
              <p className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                Move to
              </p>
              {columns
                .filter((c) => c.id !== issue.columnId)
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onMoveColumn(issue.id, c.id);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-white/[0.06]"
                  >
                    <ArrowRight className="h-3 w-3 opacity-60" />
                    {c.name}
                  </button>
                ))}
            </>
          )}

          {canDelete && (
            <>
              <div className="my-1 border-t border-slate-100 dark:border-white/[0.06]" />
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onDelete(issue);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
              >
                <Trash2 className="h-3 w-3" />
                Delete task
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function IssueWorkspace({
  projectId,
  columns,
  itemTypes = [],
  sprints = [],
  members = [],
  issues,
  total,
  page,
  totalPages,
  view,
  hasActiveFilters,
  canEdit,
  canCreate = false,
  userRole,
  currentUserId,
}: IssueWorkspaceProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(
    null
  );
  const [calendarMonth, setCalendarMonth] = React.useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [calendarCreateDate, setCalendarCreateDate] = React.useState<
    string | null
  >(null);
  const [pendingBlockedMove, setPendingBlockedMove] = React.useState<{
    issueId: string;
    columnId: string;
    taskKey: string;
    blockerCount: number;
    targetName: string;
  } | null>(null);
  const [draggedIssueId, setDraggedIssueId] = React.useState<string | null>(
    null
  );
  const [dragOverColumn, setDragOverColumn] =
    React.useState<string | null>(null);

  const [optimisticIssues, applyOptimistic] = React.useOptimistic(
    issues,
    (state: IssueListItem[], action: OptimisticAction) => {
      if (action.type === "move") {
        const targetCol = columns.find((c) => c.id === action.columnId);
        return state.map((item) =>
          item.id === action.issueId
            ? {
                ...item,
                columnId: action.columnId,
                column: targetCol
                  ? {
                      id: targetCol.id,
                      name: targetCol.name,
                      color: targetCol.color,
                      isCompleted: targetCol.isCompleted,
                    }
                  : item.column,
              }
            : item
        );
      }
      if (action.type === "delete") {
        return state.filter((item) => item.id !== action.issueId);
      }
      return state;
    }
  );

  const executeColumnChange = (issueId: string, nextColumnId: string) => {
    const targetCol = columns.find((c) => c.id === nextColumnId);

    React.startTransition(async () => {
      applyOptimistic({ type: "move", issueId, columnId: nextColumnId });
      const result = await moveIssueStatus({
        issueId,
        columnId: nextColumnId,
      });
      if (!result.success) {
        toast.error(result.error);
      } else {
        toast.success(
          targetCol ? `Moved to ${targetCol.name}` : "Moved task"
        );
      }
    });
  };

  const handleColumnChange = (issueId: string, nextColumnId: string) => {
    if (!canEdit) {
      toast.error("Viewer role cannot modify tasks.");
      return;
    }

    const targetCol = columns.find((c) => c.id === nextColumnId);
    const task = optimisticIssues.find((i) => i.id === issueId);

    if (
      targetCol?.isCompleted &&
      task &&
      task.incompleteBlockerCount > 0
    ) {
      setPendingBlockedMove({
        issueId,
        columnId: nextColumnId,
        taskKey: task.key,
        blockerCount: task.incompleteBlockerCount,
        targetName: targetCol.name,
      });
      return;
    }

    executeColumnChange(issueId, nextColumnId);
  };

  const handleDelete = (issue: IssueListItem) => {
    React.startTransition(async () => {
      applyOptimistic({ type: "delete", issueId: issue.id });
      const result = await deleteIssue({ issueId: issue.id });
      if (!result.success) {
        toast.error(result.error);
      } else {
        toast.success(`Deleted ${issue.key}`);
      }
    });
  };

  const clearFilters = () => {
    const params = new URLSearchParams();
    if (view !== "kanban") params.set("view", view);
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  const goToPage = (nextPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(nextPage));
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  if (optimisticIssues.length === 0 && view !== "calendar") {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-white/[0.1] dark:bg-[#111114]/50">
        <Inbox
          className="h-10 w-10 text-slate-400 dark:text-zinc-500"
          aria-hidden="true"
        />
        <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-zinc-100">
          {hasActiveFilters
            ? "No tasks match your filters"
            : "No tasks in this project yet"}
        </h3>
        <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-zinc-400">
          {hasActiveFilters
            ? "Try adjusting your search query, phase, or stage filters."
            : "Create your first task using the New Task button above."}
        </p>
        {hasActiveFilters && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={clearFilters}
          >
            Reset filters
          </Button>
        )}
      </div>
    );
  }

  if (view === "calendar") {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const monthLabel = calendarMonth.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });

    const firstDayOfMonth = new Date(year, month, 1);
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7; // Mon = 0 .. Sun = 6
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const tasksByDate = new Map<string, IssueListItem[]>();
    for (const item of optimisticIssues) {
      if (!item.dueDate) continue;
      const key = item.dueDate.slice(0, 10);
      const list = tasksByDate.get(key) ?? [];
      list.push(item);
      tasksByDate.set(key, list);
    }

    const todayKey = new Date().toISOString().slice(0, 10);

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-stone-900 dark:text-[#FAFAF9]">
            {monthLabel}
          </h2>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCalendarMonth(new Date(year, month - 1, 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const now = new Date();
                setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
              }}
            >
              Today
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCalendarMonth(new Date(year, month + 1, 1))}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-stone-200/80 bg-white/80 backdrop-blur-xl dark:border-stone-800/80 dark:bg-[#141210]/75">
          <div className="grid grid-cols-7 border-b border-stone-200 bg-stone-50/80 text-center text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:border-stone-800 dark:bg-stone-900/60 dark:text-[#A8A29E]">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-stone-100 dark:divide-stone-800/70">
            {Array.from({ length: totalCells }).map((_, idx) => {
              const dayNum = idx - startOffset + 1;
              const isCurrentMonth = dayNum >= 1 && dayNum <= daysInMonth;
              const cellDate = new Date(year, month, dayNum);
              const dateKey = `${cellDate.getFullYear()}-${String(
                cellDate.getMonth() + 1
              ).padStart(2, "0")}-${String(cellDate.getDate()).padStart(
                2,
                "0"
              )}`;
              const dayTasks = isCurrentMonth
                ? (tasksByDate.get(dateKey) ?? [])
                : [];
              const isToday = dateKey === todayKey;

              return (
                <div
                  key={idx}
                  onClick={() => {
                    if (isCurrentMonth && canCreate) {
                      setCalendarCreateDate(dateKey);
                    }
                  }}
                  className={cn(
                    "min-h-[112px] p-2 transition-colors",
                    isCurrentMonth
                      ? canCreate
                        ? "cursor-pointer hover:bg-stone-50/70 dark:hover:bg-stone-900/40"
                        : ""
                      : "bg-stone-50/40 opacity-40 dark:bg-stone-950/40"
                  )}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span
                      className={cn(
                        "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-medium tabular-nums",
                        isToday
                          ? "bg-amber-500 font-semibold text-stone-950"
                          : "text-stone-600 dark:text-[#A8A29E]"
                      )}
                    >
                      {cellDate.getDate()}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {dayTasks.slice(0, 3).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTaskId(t.id);
                        }}
                        className="flex w-full items-center gap-1.5 rounded border border-stone-200/80 bg-white/95 px-1.5 py-1 text-left text-[11px] transition-colors hover:border-amber-500/40 dark:border-stone-800 dark:bg-[#161311]/95"
                      >
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: t.column.color }}
                        />
                        <span className="shrink-0 font-mono text-[10px] font-semibold text-stone-500 dark:text-[#A8A29E]">
                          {t.key}
                        </span>
                        <span className="truncate text-stone-800 dark:text-stone-200">
                          {t.title}
                        </span>
                      </button>
                    ))}
                    {dayTasks.length > 3 && (
                      <p className="px-1 text-[10px] font-medium tabular-nums text-stone-400">
                        +{dayTasks.length - 3} more
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <TaskDetailDrawer
          taskId={selectedTaskId}
          onClose={() => setSelectedTaskId(null)}
          columns={columns}
          itemTypes={itemTypes}
          sprints={sprints}
          members={members}
          projectTasks={issues.map((i) => ({
            id: i.id,
            key: i.key,
            title: i.title,
          }))}
          canEdit={canEdit}
          canDelete={userRole === "ADMIN"}
          userRole={userRole}
          currentUserId={currentUserId}
        />

        {canCreate && (
          <CreateIssueDialog
            projectId={projectId}
            columns={columns}
            itemTypes={itemTypes}
            sprints={sprints}
            members={members}
            canCreate={canCreate}
            open={Boolean(calendarCreateDate)}
            onOpenChange={(open) => {
              if (!open) setCalendarCreateDate(null);
            }}
            initialDueDate={calendarCreateDate ?? ""}
            showTrigger={false}
          />
        )}
      </div>
    );
  }

  if (view === "list") {
    return (
      <div className="space-y-3">
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-[#111114]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.08] dark:bg-[#09090B]/60 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3">Task ID</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Assignee</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {optimisticIssues.map((issue) => {
                const canDeleteThis =
                  userRole === "ADMIN" ||
                  (userRole === "MEMBER" &&
                    issue.reporter.id === currentUserId);
                return (
                  <tr
                    key={issue.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-white/[0.03]"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold tabular-nums text-stone-500 dark:text-[#A8A29E]">
                      <button
                        type="button"
                        onClick={() => setSelectedTaskId(issue.id)}
                        className="hover:text-amber-500 hover:underline"
                      >
                        {issue.key}
                      </button>
                    </td>
                    <td className="max-w-md px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelectedTaskId(issue.id)}
                        className="text-left font-medium text-stone-900 hover:text-amber-500 dark:text-[#FAFAF9] dark:hover:text-amber-400"
                      >
                        {issue.title}
                      </button>
                      <div className="mt-1 flex items-center gap-2">
                        {issue.type && (
                          <Badge className="border border-stone-200 bg-stone-100 text-[10px] text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
                            <span
                              className="mr-1 inline-block h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: issue.type.color }}
                            />
                            {issue.type.name}
                          </Badge>
                        )}
                        {issue.sprintName && (
                          <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                            {issue.sprintName}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Select
                        aria-label={`Change stage for ${issue.key}`}
                        value={issue.columnId}
                        disabled={!canEdit}
                        onChange={(e) =>
                          handleColumnChange(issue.id, e.target.value)
                        }
                        className="h-8 w-36 text-xs dark:border-stone-800 dark:bg-[#141210]"
                      >
                        {columns.map((col) => (
                          <option key={col.id} value={col.id}>
                            {col.name}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        className={cn(
                          "gap-1 text-[11px]",
                          ISSUE_PRIORITY_META[issue.priority].badgeClass
                        )}
                      >
                        <PriorityGlyph priority={issue.priority} />
                        {ISSUE_PRIORITY_META[issue.priority].label}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 dark:text-zinc-300">
                      {issue.assignee ? (
                        <span className="inline-flex items-center gap-2">
                          <span
                            className={cn(
                              "flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold ring-1 ring-inset",
                              getAvatarColor(issue.assignee.name)
                            )}
                          >
                            {issue.assignee.name[0]?.toUpperCase()}
                          </span>
                          {issue.assignee.name}
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-zinc-500">
                          Unassigned
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-slate-400 dark:text-zinc-500">
                      {formatRelativeTime(issue.updatedAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canDeleteThis && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(issue)}
                          aria-label={`Delete ${issue.key}`}
                          className="h-8 w-8 text-slate-400 hover:text-red-600 dark:text-zinc-500 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
          <span className="tabular-nums">
            Showing page {page} of {totalPages} ({total} total tasks)
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => goToPage(page - 1)}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => goToPage(page + 1)}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <TaskDetailDrawer
          taskId={selectedTaskId}
          onClose={() => setSelectedTaskId(null)}
          columns={columns}
          itemTypes={itemTypes}
          sprints={sprints}
          members={members}
          projectTasks={issues.map((i) => ({
            id: i.id,
            key: i.key,
            title: i.title,
          }))}
          canEdit={canEdit}
          canDelete={userRole === "ADMIN"}
          userRole={userRole}
          currentUserId={currentUserId}
        />

        {pendingBlockedMove && (
          <Dialog
            open={Boolean(pendingBlockedMove)}
            onOpenChange={(open) => {
              if (!open) setPendingBlockedMove(null);
            }}
            title="Task Has Incomplete Blockers"
            description={`${pendingBlockedMove.taskKey} is currently blocked by ${pendingBlockedMove.blockerCount} incomplete task(s). Move to "${pendingBlockedMove.targetName}" anyway?`}
          >
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPendingBlockedMove(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => {
                  const move = pendingBlockedMove;
                  setPendingBlockedMove(null);
                  executeColumnChange(move.issueId, move.columnId);
                }}
              >
                Move Anyway
              </Button>
            </div>
          </Dialog>
        )}
      </div>
    );
  }

  // Kanban Board View (dynamic columns from project workflow)
  return (
    <>
    <div className="flex gap-4 overflow-x-auto pb-3">
      {columns.map((col) => {
        const columnIssues = optimisticIssues.filter(
          (i) => i.columnId === col.id
        );
        const isDropTarget = dragOverColumn === col.id;

        return (
          <section
            key={col.id}
            aria-label={`${col.name} column`}
            onDragOver={(e) => {
              if (canEdit) {
                e.preventDefault();
                if (dragOverColumn !== col.id) {
                  setDragOverColumn(col.id);
                }
              }
            }}
            onDragLeave={() => {
              if (dragOverColumn === col.id) {
                setDragOverColumn(null);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverColumn(null);
              if (canEdit && draggedIssueId) {
                const dragged = optimisticIssues.find(
                  (i) => i.id === draggedIssueId
                );
                if (dragged && dragged.columnId !== col.id) {
                  handleColumnChange(draggedIssueId, col.id);
                }
                setDraggedIssueId(null);
              }
            }}
            className={cn(
              "flex min-h-[460px] min-w-[260px] flex-1 flex-col rounded-xl border p-3 backdrop-blur-xl transition-all duration-200",
              isDropTarget
                ? "border-amber-500/60 bg-amber-500/10 ring-2 ring-amber-500/25 shadow-[0_0_24px_-6px_rgba(245,158,11,0.3)]"
                : "border-stone-200/80 bg-white/50 dark:border-stone-800/80 dark:bg-[#141210]/60 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)]"
            )}
          >
            {/* Column Header */}
            <div className="mb-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: col.color }}
                  aria-hidden="true"
                />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-700 dark:text-stone-300">
                  {col.name}
                </h2>
              </div>
              <span className="rounded-full bg-stone-200/80 px-2 py-0.5 text-[11px] font-medium tabular-nums text-stone-700 dark:bg-stone-800/80 dark:text-stone-300">
                {columnIssues.length}
              </span>
            </div>

            {/* Cards Stack */}
            <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto pr-0.5">
              {columnIssues.map((issue) => {
                const canDeleteThis =
                  userRole === "ADMIN" ||
                  (userRole === "MEMBER" &&
                    issue.reporter.id === currentUserId);
                const assigneeInitial = issue.assignee
                  ? issue.assignee.name[0]?.toUpperCase() ?? "?"
                  : null;

                return (
                  <article
                    key={issue.id}
                    draggable={canEdit}
                    onClick={() => setSelectedTaskId(issue.id)}
                    onDragStart={() => setDraggedIssueId(issue.id)}
                    onDragEnd={() => {
                      setDraggedIssueId(null);
                      setDragOverColumn(null);
                    }}
                    className={cn(
                      "group relative cursor-pointer rounded-xl border border-stone-200/90 bg-white/95 p-3.5 shadow-xs transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-amber-500/40 hover:shadow-[0_12px_32px_-12px_rgba(245,158,11,0.18)] dark:border-stone-800/90 dark:bg-[#161311]/95 dark:hover:border-amber-500/40 dark:hover:bg-[#1C1815]",
                      canEdit && "active:cursor-grabbing",
                      draggedIssueId === issue.id &&
                        "rotate-[1.5deg] scale-[1.02] border-amber-500/60 opacity-75 shadow-2xl"
                    )}
                  >
                    {/* Top Row: Task ID + Priority + Quick Menu */}
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-stone-500 transition-colors group-hover:text-amber-500 dark:text-[#A8A29E]">
                        {issue.key}
                      </span>
                      <div className="flex items-center gap-1">
                        <Badge
                          className={cn(
                            "gap-1 px-2 py-0.5 text-[10px] font-medium",
                            ISSUE_PRIORITY_META[issue.priority].badgeClass
                          )}
                        >
                          <PriorityGlyph priority={issue.priority} />
                          {ISSUE_PRIORITY_META[issue.priority].label}
                        </Badge>
                        <CardQuickMenu
                          issue={issue}
                          columns={columns}
                          projectId={projectId}
                          canEdit={canEdit}
                          canDelete={canDeleteThis}
                          onMoveColumn={handleColumnChange}
                          onDelete={handleDelete}
                        />
                      </div>
                    </div>

                    {/* Middle: Clamped 2-line Title */}
                    <p className="line-clamp-2 text-[13px] font-medium leading-snug text-stone-900 transition-colors group-hover:text-amber-600 dark:text-[#FAFAF9] dark:group-hover:text-amber-300">
                      {issue.title}
                    </p>

                    {/* Bottom Row: Type Chip + Due Date + Subtasks + Blocked + Comment Count + Assignee */}
                    <div className="mt-3.5 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {issue.type && (
                          <Badge className="border border-stone-200 bg-stone-100 px-1.5 py-0 text-[10px] font-medium text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
                            <span
                              className="mr-1 inline-block h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: issue.type.color }}
                            />
                            {issue.type.name}
                          </Badge>
                        )}
                        {(() => {
                          const dueMeta = getDueDateMeta(
                            issue.dueDate,
                            issue.column.isCompleted
                          );
                          if (!dueMeta) return null;
                          return (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded border px-1.5 py-0 text-[10px] font-medium tabular-nums",
                                dueMeta.className
                              )}
                            >
                              <Calendar className="h-2.5 w-2.5" />
                              {dueMeta.label}
                            </span>
                          );
                        })()}
                        {issue.subtaskTotal > 0 && (
                          <span className="inline-flex items-center gap-1 rounded border border-stone-200 bg-stone-100 px-1.5 py-0 text-[10px] font-medium tabular-nums text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
                            <CheckSquare className="h-2.5 w-2.5" />
                            {issue.subtaskCompleted}/{issue.subtaskTotal}
                          </span>
                        )}
                        {issue.incompleteBlockerCount > 0 && (
                          <span
                            title={`Blocked by ${issue.incompleteBlockerCount} task(s)`}
                            className="inline-flex items-center gap-1 rounded border border-red-500/30 bg-red-500/15 px-1.5 py-0 text-[10px] font-medium text-red-700 dark:text-red-300"
                          >
                            <ShieldAlert className="h-2.5 w-2.5" />
                            Blocked
                          </span>
                        )}
                        {issue.recurrence && issue.recurrence !== "NONE" && (
                          <span
                            title={`Repeats ${issue.recurrence.toLowerCase().replace("_", " ")}`}
                            className="inline-flex items-center text-amber-500"
                          >
                            <Repeat className="h-3 w-3" />
                          </span>
                        )}
                        {issue.commentCount > 0 && (
                          <span
                            className="inline-flex items-center gap-1 tabular-nums text-slate-400 dark:text-zinc-500"
                            title={`${issue.commentCount} comment${issue.commentCount === 1 ? "" : "s"}`}
                          >
                            <MessageSquare className="h-3 w-3" />
                            {issue.commentCount}
                          </span>
                        )}
                      </div>

                      {issue.assignee && assigneeInitial ? (
                        <span
                          title={`Assigned to ${issue.assignee.name}`}
                          className={cn(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ring-1 ring-inset",
                            getAvatarColor(issue.assignee.name)
                          )}
                        >
                          {assigneeInitial}
                        </span>
                      ) : (
                        <span
                          title="Unassigned"
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-dashed border-slate-300 text-[10px] text-slate-400 dark:border-white/15 dark:text-zinc-600"
                        >
                          —
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>

    <TaskDetailDrawer
      taskId={selectedTaskId}
      onClose={() => setSelectedTaskId(null)}
      columns={columns}
      itemTypes={itemTypes}
      sprints={sprints}
      members={members}
      projectTasks={issues.map((i) => ({
        id: i.id,
        key: i.key,
        title: i.title,
      }))}
      canEdit={canEdit}
      canDelete={userRole === "ADMIN"}
      userRole={userRole}
      currentUserId={currentUserId}
    />

    {pendingBlockedMove && (
      <Dialog
        open={Boolean(pendingBlockedMove)}
        onOpenChange={(open) => {
          if (!open) setPendingBlockedMove(null);
        }}
        title="Task Has Incomplete Blockers"
        description={`${pendingBlockedMove.taskKey} is currently blocked by ${pendingBlockedMove.blockerCount} incomplete task(s). Move to "${pendingBlockedMove.targetName}" anyway?`}
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setPendingBlockedMove(null)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => {
              const move = pendingBlockedMove;
              setPendingBlockedMove(null);
              executeColumnChange(move.issueId, move.columnId);
            }}
          >
            Move Anyway
          </Button>
        </div>
      </Dialog>
    )}
    </>
  );
}
