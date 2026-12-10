"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MessageSquare, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { addComment } from "@/actions/comment";
import { deleteIssue, updateIssue } from "@/actions/issue";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ISSUE_PRIORITIES } from "@/lib/validations";
import {
  cn,
  formatRelativeTime,
  ISSUE_PRIORITY_META,
} from "@/lib/utils";
import type {
  IssueDetail,
  SprintSummary,
  UserSummary,
  WorkItemTypeSummary,
  WorkflowColumnSummary,
} from "@/types";

interface IssueDetailEditorProps {
  issue: IssueDetail;
  columns: WorkflowColumnSummary[];
  itemTypes: WorkItemTypeSummary[];
  sprints: SprintSummary[];
  members: UserSummary[];
  canEdit: boolean;
  canDelete: boolean;
}

export function IssueDetailEditor({
  issue,
  columns,
  itemTypes,
  sprints,
  members,
  canEdit,
  canDelete,
}: IssueDetailEditorProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [isCommenting, startCommentTransition] = React.useTransition();
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[]>
  >({});

  const [title, setTitle] = React.useState(issue.title);
  const [description, setDescription] = React.useState(issue.description ?? "");
  const [columnId, setColumnId] = React.useState(issue.columnId);
  const [priority, setPriority] = React.useState(issue.priority);
  const [typeId, setTypeId] = React.useState(issue.typeId ?? "");
  const [sprintId, setSprintId] = React.useState(issue.sprintId ?? "");
  const [assigneeId, setAssigneeId] = React.useState(issue.assignee?.id ?? "");
  const [commentBody, setCommentBody] = React.useState("");

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    startTransition(async () => {
      const result = await updateIssue({
        issueId: issue.id,
        title,
        description: description.trim() || null,
        columnId,
        priority,
        typeId: typeId || null,
        sprintId: sprintId || null,
        assigneeId: assigneeId || null,
      });

      if (!result.success) {
        if (result.fieldErrors) setFieldErrors(result.fieldErrors);
        toast.error(result.error);
        return;
      }

      toast.success(`Updated ${issue.key}`);
      router.refresh();
    });
  };

  const handleDelete = () => {
    startTransition(async () => {
      const result = await deleteIssue({ issueId: issue.id });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(`Deleted ${issue.key}`);
      router.push(`/projects/${issue.projectId}`);
    });
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim()) return;

    startCommentTransition(async () => {
      const result = await addComment({
        issueId: issue.id,
        body: commentBody,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      setCommentBody("");
      toast.success("Comment added");
      router.refresh();
    });
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Main Form + Comments */}
      <div className="space-y-6 lg:col-span-2">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded bg-stone-100 px-2 py-0.5 font-mono text-xs font-semibold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                {issue.key}
              </span>
              <Badge className="border border-stone-200 bg-stone-100 text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
                <span
                  className="mr-1.5 inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: issue.column.color }}
                />
                {issue.column.name}
              </Badge>
              {issue.type && (
                <Badge className="border border-stone-200 bg-stone-100 text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
                  <span
                    className="mr-1.5 inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: issue.type.color }}
                  />
                  {issue.type.name}
                </Badge>
              )}
            </div>
            {canDelete && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleDelete}
                disabled={isPending}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="detail-title"
              className="text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Title
            </label>
            <Input
              id="detail-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={!canEdit || isPending}
              required
            />
            {fieldErrors.title && (
              <p className="text-xs text-red-600">{fieldErrors.title[0]}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="detail-description"
              className="text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Description
            </label>
            <Textarea
              id="detail-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={5}
              placeholder="No description provided."
              disabled={!canEdit || isPending}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label
                htmlFor="detail-status"
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Stage
              </label>
              <Select
                id="detail-status"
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
              <label
                htmlFor="detail-priority"
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Priority
              </label>
              <Select
                id="detail-priority"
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
              <label
                htmlFor="detail-type"
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Type
              </label>
              <Select
                id="detail-type"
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
              <label
                htmlFor="detail-sprint"
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Phase
              </label>
              <Select
                id="detail-sprint"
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
              <label
                htmlFor="detail-assignee"
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Assignee
              </label>
              <Select
                id="detail-assignee"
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

          {canEdit && (
            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          )}
        </form>

        {/* Comments */}
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <MessageSquare className="h-4 w-4" />
            Comments ({issue.comments.length})
          </h2>

          {issue.comments.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No comments yet.
            </p>
          ) : (
            <ul className="space-y-3">
              {issue.comments.map((comment) => (
                <li
                  key={comment.id}
                  className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {comment.author.name}
                    </span>
                    <span className="text-slate-400">
                      {formatRelativeTime(comment.createdAt)}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">
                    {comment.body}
                  </p>
                </li>
              ))}
            </ul>
          )}

          {canEdit && (
            <form onSubmit={handleAddComment} className="space-y-2 pt-2">
              <Textarea
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder="Write a comment..."
                aria-label="Add a comment"
                rows={2}
                disabled={isCommenting}
              />
              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={isCommenting || !commentBody.trim()}
                >
                  {isCommenting ? "Posting..." : "Post Comment"}
                </Button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Metadata & Activity Timeline */}
      <aside className="space-y-6">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-sm dark:border-slate-800 dark:bg-slate-900/60">
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">
            Details
          </h3>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Reporter</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">
                {issue.reporter.name}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Priority</dt>
              <dd>
                <Badge
                  className={cn(
                    "text-[10px]",
                    ISSUE_PRIORITY_META[issue.priority].badgeClass
                  )}
                >
                  {ISSUE_PRIORITY_META[issue.priority].label}
                </Badge>
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Created</dt>
              <dd className="text-slate-700 dark:text-slate-300">
                {formatRelativeTime(issue.createdAt)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Updated</dt>
              <dd className="text-slate-700 dark:text-slate-300">
                {formatRelativeTime(issue.updatedAt)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Activity
          </h3>
          {issue.activityLogs.length === 0 ? (
            <p className="text-xs text-slate-500">No activity recorded.</p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {issue.activityLogs.map((log) => (
                <li
                  key={log.id}
                  className="border-l-2 border-slate-200 pl-2.5 dark:border-slate-800"
                >
                  <p className="text-slate-700 dark:text-slate-300">
                    <span className="font-medium">{log.actor.name}</span>{" "}
                    <span className="text-slate-500">
                      {log.action.toLowerCase().replaceAll("_", " ")}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {formatRelativeTime(log.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
