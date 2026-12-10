"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckSquare,
  ExternalLink,
  Eye,
  FileText,
  Link2,
  Loader2,
  MessageSquare,
  Paperclip,
  Plus,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { Role } from "@prisma/client";
import { toast } from "sonner";
import { addComment, deleteComment } from "@/actions/comment";
import { deleteIssue, fetchTaskDetail, updateIssue } from "@/actions/issue";
import {
  addTaskDependency,
  addTaskLink,
  createSubtask,
  deleteSubtask,
  deleteTaskAttachment,
  removeTaskDependency,
  toggleSubtask,
} from "@/actions/task-extras";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn, formatRelativeTime, ISSUE_PRIORITY_META } from "@/lib/utils";
import { ISSUE_PRIORITIES, RECURRENCE_OPTIONS } from "@/lib/validations";
import type {
  IssueDetail,
  SprintSummary,
  UserSummary,
  WorkItemTypeSummary,
  WorkflowColumnSummary,
} from "@/types";

interface TaskDetailDrawerProps {
  taskId: string | null;
  onClose: () => void;
  columns: WorkflowColumnSummary[];
  itemTypes: WorkItemTypeSummary[];
  sprints: SprintSummary[];
  members: UserSummary[];
  projectTasks?: Array<{ id: string; key: string; title: string }>;
  canEdit: boolean;
  canDelete?: boolean;
  userRole?: Role;
  currentUserId?: string;
}

function formatBytes(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function TaskDetailDrawer({
  taskId,
  onClose,
  columns,
  itemTypes,
  sprints,
  members,
  projectTasks = [],
  canEdit,
  canDelete = false,
  userRole,
  currentUserId,
}: TaskDetailDrawerProps) {
  const router = useRouter();
  const [task, setTask] = React.useState<IssueDetail | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const [isCommenting, startCommentTransition] = React.useTransition();

  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [columnId, setColumnId] = React.useState("");
  const [priority, setPriority] =
    React.useState<IssueDetail["priority"]>("MEDIUM");
  const [typeId, setTypeId] = React.useState("");
  const [sprintId, setSprintId] = React.useState("");
  const [assigneeId, setAssigneeId] = React.useState("");
  const [dueDate, setDueDate] = React.useState("");
  const [recurrence, setRecurrence] = React.useState<string>("NONE");
  const [commentBody, setCommentBody] = React.useState("");

  // Subtasks
  const [newSubtaskTitle, setNewSubtaskTitle] = React.useState("");

  // Dependencies
  const [blockerQuery, setBlockerQuery] = React.useState("");
  const [selectedBlockerId, setSelectedBlockerId] = React.useState("");

  // Attachments & Links
  const [attachMode, setAttachMode] = React.useState<"link" | "file">("link");
  const [linkTitle, setLinkTitle] = React.useState("");
  const [linkUrl, setLinkUrl] = React.useState("");
  const [uploading, setUploading] = React.useState(false);

  const hydrateTask = React.useCallback((d: IssueDetail) => {
    setTask(d);
    setTitle(d.title);
    setDescription(d.description ?? "");
    setColumnId(d.columnId);
    setPriority(d.priority);
    setTypeId(d.typeId ?? "");
    setSprintId(d.sprintId ?? "");
    setAssigneeId(d.assignee?.id ?? "");
    setDueDate(d.dueDate ? d.dueDate.slice(0, 10) : "");
    setRecurrence(d.recurrence ?? "NONE");
  }, []);

  const refreshTask = React.useCallback(
    async (id: string) => {
      const refreshed = await fetchTaskDetail(id);
      if (refreshed.success) hydrateTask(refreshed.data);
    },
    [hydrateTask]
  );

  React.useEffect(() => {
    if (!taskId) {
      setTask(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetchTaskDetail(taskId).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (!res.success) {
        toast.error(res.error);
        onClose();
        return;
      }
      hydrateTask(res.data);
    });

    return () => {
      cancelled = true;
    };
  }, [taskId, onClose, hydrateTask]);

  React.useEffect(() => {
    if (!taskId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [taskId, onClose]);

  if (!taskId) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    startTransition(async () => {
      const result = await updateIssue({
        issueId: task.id,
        title,
        description: description.trim() || null,
        columnId,
        priority,
        typeId: typeId || null,
        sprintId: sprintId || null,
        assigneeId: assigneeId || null,
        dueDate: dueDate || null,
        recurrence:
          recurrence === "NONE"
            ? null
            : (recurrence as (typeof RECURRENCE_OPTIONS)[number]),
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(`Updated ${task.key}`);
      await refreshTask(task.id);
      router.refresh();
    });
  };

  const handleDelete = () => {
    if (!task) return;
    startTransition(async () => {
      const result = await deleteIssue({ issueId: task.id });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(`Deleted ${task.key}`);
      onClose();
      router.refresh();
    });
  };

  const handleAddSubtask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !newSubtaskTitle.trim()) return;
    startTransition(async () => {
      const res = await createSubtask({
        taskId: task.id,
        title: newSubtaskTitle.trim(),
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setNewSubtaskTitle("");
      await refreshTask(task.id);
      router.refresh();
    });
  };

  const handleToggleSubtask = (subtaskId: string, nextCompleted: boolean) => {
    if (!task || !canEdit) return;
    startTransition(async () => {
      const res = await toggleSubtask({ subtaskId, isCompleted: nextCompleted });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      await refreshTask(task.id);
      router.refresh();
    });
  };

  const handleDeleteSubtask = (subtaskId: string) => {
    if (!task) return;
    startTransition(async () => {
      const res = await deleteSubtask({ subtaskId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      await refreshTask(task.id);
      router.refresh();
    });
  };

  const handleAddBlocker = () => {
    if (!task || !selectedBlockerId) return;
    startTransition(async () => {
      const res = await addTaskDependency({
        blockedTaskId: task.id,
        blockingTaskId: selectedBlockerId,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setSelectedBlockerId("");
      setBlockerQuery("");
      toast.success(`Added ${res.data.key} as blocker`);
      await refreshTask(task.id);
      router.refresh();
    });
  };

  const handleRemoveBlocker = (dependencyId: string) => {
    if (!task) return;
    startTransition(async () => {
      const res = await removeTaskDependency({ dependencyId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Blocker removed");
      await refreshTask(task.id);
      router.refresh();
    });
  };

  const handleAddLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !linkTitle.trim() || !linkUrl.trim()) return;
    startTransition(async () => {
      const res = await addTaskLink({
        taskId: task.id,
        title: linkTitle.trim(),
        url: linkUrl.trim(),
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setLinkTitle("");
      setLinkUrl("");
      toast.success("Link attached");
      await refreshTask(task.id);
      router.refresh();
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!task || !file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File size must be 10MB or less.");
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("taskId", task.id);
      fd.append("file", file);

      const res = await fetch("/api/attachments/upload", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error ?? "Upload failed");
        return;
      }
      toast.success(`Attached ${file.name}`);
      await refreshTask(task.id);
      router.refresh();
    } catch {
      toast.error("Unable to upload file");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleDeleteAttachment = (attachmentId: string) => {
    if (!task) return;
    startTransition(async () => {
      const res = await deleteTaskAttachment({ attachmentId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Attachment removed");
      await refreshTask(task.id);
      router.refresh();
    });
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !commentBody.trim()) return;
    startCommentTransition(async () => {
      const result = await addComment({
        issueId: task.id,
        body: commentBody,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      setCommentBody("");
      toast.success("Comment added");
      await refreshTask(task.id);
      router.refresh();
    });
  };

  const handleDeleteComment = (commentId: string) => {
    if (!task) return;
    startCommentTransition(async () => {
      const result = await deleteComment(commentId);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Comment deleted");
      await refreshTask(task.id);
      router.refresh();
    });
  };

  const availableBlockers = projectTasks.filter((pt) => {
    if (!task || pt.id === task.id) return false;
    if (task.blockedBy.some((b) => b.taskId === pt.id)) return false;
    if (!blockerQuery.trim()) return true;
    const q = blockerQuery.toLowerCase();
    return (
      pt.key.toLowerCase().includes(q) || pt.title.toLowerCase().includes(q)
    );
  });

  const subtaskPct =
    task && task.subtasks.length > 0
      ? Math.round(
          (task.subtasks.filter((s) => s.isCompleted).length /
            task.subtasks.length) *
            100
        )
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Task details"
    >
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-stone-200 bg-white/95 shadow-2xl backdrop-blur-2xl dark:border-stone-800 dark:bg-[#161311]/95">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3.5 dark:border-stone-800">
          <div className="flex items-center gap-2">
            {task ? (
              <>
                <span className="rounded bg-stone-100 px-2 py-0.5 font-mono text-xs font-semibold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                  {task.key}
                </span>
                <Link
                  href={`/projects/${task.projectId}/issues/${task.id}`}
                  className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-amber-500 dark:text-[#A8A29E]"
                >
                  <ExternalLink className="h-3 w-3" />
                  Full view
                </Link>
              </>
            ) : (
              <span className="text-xs text-stone-500">Task Details</span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {task && canDelete && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handleDelete}
                disabled={isPending}
                aria-label="Delete task"
                className="h-8 w-8 text-stone-400 hover:text-red-500"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="rounded-md p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {loading || !task ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-9 w-3/4 rounded-lg bg-stone-200 dark:bg-stone-800/70" />
              <div className="h-24 w-full rounded-lg bg-stone-200 dark:bg-stone-800/70" />
              <div className="grid grid-cols-3 gap-3">
                <div className="h-9 rounded-lg bg-stone-200 dark:bg-stone-800/70" />
                <div className="h-9 rounded-lg bg-stone-200 dark:bg-stone-800/70" />
                <div className="h-9 rounded-lg bg-stone-200 dark:bg-stone-800/70" />
              </div>
            </div>
          ) : (
            <>
              {!canEdit && (
                <div className="flex items-center gap-2 rounded-lg border border-stone-200 bg-stone-100/80 px-3 py-2 text-xs text-stone-600 dark:border-stone-800 dark:bg-stone-900/70 dark:text-[#A8A29E]">
                  <Eye className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                  <span>You have view-only access to this project.</span>
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-stone-500 dark:text-[#A8A29E]">
                    Title
                  </label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    disabled={!canEdit || isPending}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-stone-500 dark:text-[#A8A29E]">
                    Description
                  </label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    placeholder="Add details..."
                    disabled={!canEdit || isPending}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-stone-500 dark:text-[#A8A29E]">
                      Stage
                    </label>
                    <Select
                      value={columnId}
                      onChange={(e) => setColumnId(e.target.value)}
                      disabled={!canEdit || isPending}
                    >
                      {columns.map((col) => (
                        <option key={col.id} value={col.id}>
                          {col.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-stone-500 dark:text-[#A8A29E]">
                      Priority
                    </label>
                    <Select
                      value={priority}
                      onChange={(e) =>
                        setPriority(e.target.value as IssueDetail["priority"])
                      }
                      disabled={!canEdit || isPending}
                    >
                      {ISSUE_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {ISSUE_PRIORITY_META[p].label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-stone-500 dark:text-[#A8A29E]">
                      Type
                    </label>
                    <Select
                      value={typeId}
                      onChange={(e) => setTypeId(e.target.value)}
                      disabled={!canEdit || isPending}
                    >
                      <option value="">None</option>
                      {itemTypes.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-stone-500 dark:text-[#A8A29E]">
                      Phase
                    </label>
                    <Select
                      value={sprintId}
                      onChange={(e) => setSprintId(e.target.value)}
                      disabled={!canEdit || isPending}
                    >
                      <option value="">Upcoming (Unscheduled)</option>
                      {sprints.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-stone-500 dark:text-[#A8A29E]">
                      Assignee
                    </label>
                    <Select
                      value={assigneeId}
                      onChange={(e) => setAssigneeId(e.target.value)}
                      disabled={!canEdit || isPending}
                    >
                      <option value="">Unassigned</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                {/* Due Date with 1-click presets */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-medium text-stone-500 dark:text-[#A8A29E]">
                      Due Date
                    </label>
                    {canEdit && (
                      <div className="flex items-center gap-1">
                        {[
                          { label: "Today", days: 0 },
                          { label: "Tomorrow", days: 1 },
                          { label: "Next Week", days: 7 },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              const d = new Date();
                              d.setDate(d.getDate() + preset.days);
                              setDueDate(d.toISOString().slice(0, 10));
                            }}
                            className="rounded border border-stone-200 px-1.5 py-0.5 text-[10px] font-medium text-stone-600 hover:border-amber-500/40 hover:text-amber-600 dark:border-stone-800 dark:text-stone-400 dark:hover:text-amber-400"
                          >
                            {preset.label}
                          </button>
                        ))}
                        {dueDate && (
                          <button
                            type="button"
                            onClick={() => setDueDate("")}
                            className="rounded px-1.5 py-0.5 text-[10px] font-medium text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <Input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    disabled={!canEdit || isPending}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-stone-500 dark:text-[#A8A29E]">
                    Repeat
                  </label>
                  <Select
                    value={recurrence}
                    onChange={(e) => setRecurrence(e.target.value)}
                    disabled={!canEdit || isPending}
                  >
                    {RECURRENCE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt === "NONE"
                          ? "Does not repeat"
                          : opt === "DAILY"
                            ? "Daily"
                            : opt === "WEEKLY"
                              ? "Weekly"
                              : "Every Phase"}
                      </option>
                    ))}
                  </Select>
                </div>

                {canEdit && (
                  <div className="flex justify-end">
                    <Button type="submit" size="sm" disabled={isPending}>
                      {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Save Changes
                    </Button>
                  </div>
                )}
              </form>

              {/* Subtasks & Checklist */}
              <div className="space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-[#A8A29E]">
                    <CheckSquare className="h-3.5 w-3.5 text-amber-500" />
                    Subtasks
                  </div>
                  {task.subtasks.length > 0 && (
                    <span className="text-xs font-medium tabular-nums text-stone-500 dark:text-[#A8A29E]">
                      {task.subtasks.filter((s) => s.isCompleted).length}/
                      {task.subtasks.length} ({subtaskPct}%)
                    </span>
                  )}
                </div>

                {task.subtasks.length > 0 && (
                  <>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all duration-300"
                        style={{ width: `${subtaskPct}%` }}
                      />
                    </div>
                    <ul className="space-y-1.5">
                      {task.subtasks.map((sub) => (
                        <li
                          key={sub.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-stone-200/70 bg-stone-50/60 px-3 py-1.5 text-xs dark:border-stone-800/80 dark:bg-stone-900/40"
                        >
                          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              checked={sub.isCompleted}
                              disabled={!canEdit || isPending}
                              onChange={(e) =>
                                handleToggleSubtask(sub.id, e.target.checked)
                              }
                              className="h-3.5 w-3.5 rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                            />
                            <span
                              className={cn(
                                "truncate",
                                sub.isCompleted
                                  ? "text-stone-400 line-through"
                                  : "text-stone-800 dark:text-stone-200"
                              )}
                            >
                              {sub.title}
                            </span>
                          </label>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleDeleteSubtask(sub.id)}
                              disabled={isPending}
                              aria-label="Delete subtask"
                              className="text-stone-400 hover:text-red-500"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </>
                )}

                {canEdit && (
                  <form onSubmit={handleAddSubtask} className="flex gap-2">
                    <Input
                      value={newSubtaskTitle}
                      onChange={(e) => setNewSubtaskTitle(e.target.value)}
                      placeholder="Add a checklist item..."
                      disabled={isPending}
                      className="h-8 flex-1 text-xs"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      variant="outline"
                      disabled={isPending || !newSubtaskTitle.trim()}
                      className="h-8"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </Button>
                  </form>
                )}
              </div>

              {/* Dependencies (Blocked By) */}
              <div className="space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-[#A8A29E]">
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
                  Blocked By ({task.blockedBy.length})
                </div>

                {task.blockedBy.length > 0 && (
                  <div className="space-y-1.5">
                    {task.blockedBy.map((dep) => (
                      <div
                        key={dep.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-stone-200/80 bg-stone-50/70 px-3 py-2 text-xs dark:border-stone-800 dark:bg-stone-900/50"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="rounded bg-stone-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                            {dep.key}
                          </span>
                          <span className="truncate text-stone-800 dark:text-stone-200">
                            {dep.title}
                          </span>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium",
                              dep.isCompleted
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            )}
                          >
                            {dep.columnName}
                          </span>
                        </div>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleRemoveBlocker(dep.id)}
                            disabled={isPending}
                            aria-label={`Remove blocker ${dep.key}`}
                            className="text-stone-400 hover:text-red-500"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {canEdit && projectTasks.length > 1 && (
                  <div className="space-y-2">
                    <Input
                      value={blockerQuery}
                      onChange={(e) => setBlockerQuery(e.target.value)}
                      placeholder="Search tasks to link as blocker..."
                      className="h-8 text-xs"
                    />
                    <div className="flex gap-2">
                      <select
                        value={selectedBlockerId}
                        onChange={(e) => setSelectedBlockerId(e.target.value)}
                        aria-label="Select blocking task"
                        className="h-8 flex-1 rounded-md border border-stone-200 bg-white px-2 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500/50 dark:border-stone-800 dark:bg-[#141210] dark:text-[#FAFAF9]"
                      >
                        <option value="">Select a blocking task...</option>
                        {availableBlockers.slice(0, 25).map((pt) => (
                          <option key={pt.id} value={pt.id}>
                            {pt.key} — {pt.title}
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleAddBlocker}
                        disabled={isPending || !selectedBlockerId}
                        className="h-8"
                      >
                        Link
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {/* Attachments & Links */}
              <div className="space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-[#A8A29E]">
                    <Paperclip className="h-3.5 w-3.5 text-amber-500" />
                    Attachments & Links ({task.attachments.length})
                  </div>
                  {canEdit && (
                    <div className="flex gap-1 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setAttachMode("link")}
                        className={cn(
                          "rounded px-2 py-0.5 font-medium transition-colors",
                          attachMode === "link"
                            ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                            : "text-stone-500 hover:text-stone-800 dark:text-stone-400"
                        )}
                      >
                        Link
                      </button>
                      <button
                        type="button"
                        onClick={() => setAttachMode("file")}
                        className={cn(
                          "rounded px-2 py-0.5 font-medium transition-colors",
                          attachMode === "file"
                            ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                            : "text-stone-500 hover:text-stone-800 dark:text-stone-400"
                        )}
                      >
                        File
                      </button>
                    </div>
                  )}
                </div>

                {task.attachments.length > 0 && (
                  <div className="space-y-1.5">
                    {task.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-stone-200/80 bg-stone-50/70 px-3 py-2 text-xs dark:border-stone-800 dark:bg-stone-900/50"
                      >
                        <a
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex min-w-0 flex-1 items-center gap-2 text-stone-800 hover:text-amber-500 dark:text-stone-200"
                        >
                          {att.type === "LINK" ? (
                            <Link2 className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                          ) : (
                            <FileText className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                          )}
                          <span className="truncate font-medium">
                            {att.title}
                          </span>
                          {att.fileSize && (
                            <span className="shrink-0 text-[10px] tabular-nums text-stone-400">
                              {formatBytes(att.fileSize)}
                            </span>
                          )}
                          <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                        </a>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleDeleteAttachment(att.id)}
                            disabled={isPending}
                            aria-label={`Remove ${att.title}`}
                            className="text-stone-400 hover:text-red-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {canEdit &&
                  (attachMode === "link" ? (
                    <form onSubmit={handleAddLink} className="grid gap-2 sm:grid-cols-5">
                      <Input
                        value={linkTitle}
                        onChange={(e) => setLinkTitle(e.target.value)}
                        placeholder="Label (e.g. Figma)"
                        disabled={isPending}
                        className="h-8 text-xs sm:col-span-2"
                      />
                      <Input
                        type="url"
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                        placeholder="https://..."
                        disabled={isPending}
                        className="h-8 text-xs sm:col-span-2"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        variant="outline"
                        disabled={isPending || !linkTitle.trim() || !linkUrl.trim()}
                        className="h-8"
                      >
                        Attach
                      </Button>
                    </form>
                  ) : (
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-stone-300 px-3 py-3 text-xs text-stone-500 transition-colors hover:border-amber-500/50 hover:text-amber-500 dark:border-stone-700 dark:text-[#A8A29E]">
                      {uploading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      <span>
                        {uploading
                          ? "Uploading..."
                          : "Choose a file (images, PDFs, docs up to 10MB)"}
                      </span>
                      <input
                        type="file"
                        onChange={handleFileUpload}
                        disabled={uploading}
                        className="hidden"
                      />
                    </label>
                  ))}
              </div>

              {/* Comments Section */}
              <div className="space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-[#A8A29E]">
                  <MessageSquare className="h-3.5 w-3.5" />
                  Comments ({task.comments.length})
                </div>

                {task.comments.length > 0 && (
                  <div className="space-y-2.5">
                    {task.comments.map((c) => {
                      const canRemoveComment =
                        userRole === "ADMIN" ||
                        (canEdit && currentUserId === c.author.id);

                      return (
                        <div
                          key={c.id}
                          className="rounded-lg border border-stone-200 bg-stone-50/70 p-3 text-xs dark:border-stone-800 dark:bg-stone-900/50"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 font-medium text-stone-900 dark:text-[#FAFAF9]">
                              <UserAvatar
                                name={c.author.name}
                                email={c.author.email}
                                size="xs"
                              />
                              {c.author.name}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] tabular-nums text-stone-400">
                                {formatRelativeTime(c.createdAt)}
                              </span>
                              {canRemoveComment && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(c.id)}
                                  disabled={isCommenting}
                                  aria-label="Delete comment"
                                  className="rounded p-0.5 text-stone-400 transition-colors hover:text-red-500"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap text-stone-700 dark:text-stone-300">
                            {c.body}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {canEdit && (
                  <form onSubmit={handleAddComment} className="space-y-2">
                    <Textarea
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      placeholder="Write a comment..."
                      rows={2}
                      disabled={isCommenting}
                    />
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        size="sm"
                        variant="outline"
                        disabled={isCommenting || !commentBody.trim()}
                      >
                        {isCommenting ? "Posting..." : "Post Comment"}
                      </Button>
                    </div>
                  </form>
                )}
              </div>

              {/* Recent Activity */}
              {task.activityLogs.length > 0 && (
                <div className="space-y-2 border-t border-stone-200 pt-4 dark:border-stone-800">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-[#A8A29E]">
                    Recent Activity
                  </p>
                  <ul className="space-y-1.5 text-xs text-stone-500 dark:text-[#A8A29E]">
                    {task.activityLogs.slice(0, 6).map((log) => (
                      <li key={log.id} className="flex justify-between gap-2">
                        <span>
                          <span className="font-medium text-stone-700 dark:text-stone-300">
                            {log.actor.name}
                          </span>{" "}
                          {log.action.toLowerCase().replaceAll("_", " ")}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {formatRelativeTime(log.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
