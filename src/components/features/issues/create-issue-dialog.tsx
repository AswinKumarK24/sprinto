"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { createIssue } from "@/actions/issue";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ISSUE_PRIORITIES,
  RECURRENCE_OPTIONS,
  type CreateIssueInput,
} from "@/lib/validations";
import { ISSUE_PRIORITY_META } from "@/lib/utils";
import type {
  SprintSummary,
  UserSummary,
  WorkItemTypeSummary,
  WorkflowColumnSummary,
} from "@/types";

interface CreateIssueDialogProps {
  projectId: string;
  columns: WorkflowColumnSummary[];
  itemTypes: WorkItemTypeSummary[];
  sprints: SprintSummary[];
  members: UserSummary[];
  canCreate: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  initialDueDate?: string;
  showTrigger?: boolean;
}

export function CreateIssueDialog({
  projectId,
  columns,
  itemTypes,
  sprints,
  members,
  canCreate,
  open: controlledOpen,
  onOpenChange,
  initialDueDate,
  showTrigger = true,
}: CreateIssueDialogProps) {
  const [internalOpen, setInternalOpen] = React.useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const [isPending, startTransition] = React.useTransition();
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[]>
  >({});

  const activeSprint = sprints.find((s) => s.status === "ACTIVE");
  const defaultColumnId = columns[0]?.id ?? "";
  const defaultTypeId = itemTypes[0]?.id ?? "";

  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [columnId, setColumnId] = React.useState<string>(defaultColumnId);
  const [priority, setPriority] =
    React.useState<CreateIssueInput["priority"]>("MEDIUM");
  const [typeId, setTypeId] = React.useState<string>(defaultTypeId);
  const [sprintId, setSprintId] = React.useState<string>(
    activeSprint?.id ?? ""
  );
  const [assigneeId, setAssigneeId] = React.useState<string>("");
  const [dueDate, setDueDate] = React.useState<string>(initialDueDate ?? "");
  const [recurrence, setRecurrence] =
    React.useState<NonNullable<CreateIssueInput["recurrence"]>>("NONE");

  React.useEffect(() => {
    if (open && initialDueDate !== undefined) {
      setDueDate(initialDueDate);
    }
  }, [open, initialDueDate]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setColumnId(defaultColumnId);
    setPriority("MEDIUM");
    setTypeId(defaultTypeId);
    setSprintId(activeSprint?.id ?? "");
    setAssigneeId("");
    setDueDate(initialDueDate ?? "");
    setRecurrence("NONE");
    setFieldErrors({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    startTransition(async () => {
      const result = await createIssue({
        projectId,
        title,
        description: description.trim() || null,
        columnId: columnId || undefined,
        priority,
        typeId: typeId || null,
        sprintId: sprintId || null,
        assigneeId: assigneeId || null,
        dueDate: dueDate || null,
        recurrence: recurrence === "NONE" ? null : recurrence,
      });

      if (!result.success) {
        if (result.fieldErrors) {
          setFieldErrors(result.fieldErrors);
        }
        toast.error(result.error);
        return;
      }

      toast.success(`Created task ${result.data.key}`);
      resetForm();
      setOpen(false);
    });
  };

  if (!canCreate) {
    return null;
  }

  return (
    <>
      {showTrigger && (
        <Button
          type="button"
          onClick={() => setOpen(true)}
          title="Create a new task"
        >
          <Plus className="h-4 w-4" />
          New Task
        </Button>
      )}

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setFieldErrors({});
        }}
        title="Create Task"
        description="Add a new task to this project."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="issue-title"
              className="text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Title *
            </label>
            <Input
              id="issue-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Add rate limiting to webhook endpoint"
              disabled={isPending}
              required
            />
            {fieldErrors.title && (
              <p className="text-xs text-red-600 dark:text-red-400">
                {fieldErrors.title[0]}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="issue-description"
              className="text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Description
            </label>
            <Textarea
              id="issue-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Steps to reproduce, acceptance criteria, or context..."
              rows={3}
              disabled={isPending}
            />
            {fieldErrors.description && (
              <p className="text-xs text-red-600 dark:text-red-400">
                {fieldErrors.description[0]}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="issue-type"
                className="text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Type
              </label>
              <Select
                id="issue-type"
                value={typeId}
                onChange={(e) => setTypeId(e.target.value)}
                disabled={isPending}
              >
                <option value="">None</option>
                {itemTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="issue-priority"
                className="text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Priority
              </label>
              <Select
                id="issue-priority"
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as CreateIssueInput["priority"])
                }
                disabled={isPending}
              >
                {ISSUE_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {ISSUE_PRIORITY_META[p].label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="issue-status"
                className="text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Stage
              </label>
              <Select
                id="issue-status"
                value={columnId}
                onChange={(e) => setColumnId(e.target.value)}
                disabled={isPending}
              >
                {columns.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="issue-due-date"
                className="text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Due Date
              </label>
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
            </div>
            <Input
              id="issue-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="issue-recurrence"
              className="text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Repeat
            </label>
            <Select
              id="issue-recurrence"
              value={recurrence}
              onChange={(e) =>
                setRecurrence(
                  e.target.value as NonNullable<CreateIssueInput["recurrence"]>
                )
              }
              disabled={isPending}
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="issue-sprint"
                className="text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Phase
              </label>
              <Select
                id="issue-sprint"
                value={sprintId}
                onChange={(e) => setSprintId(e.target.value)}
                disabled={isPending}
              >
                <option value="">Upcoming (Unscheduled)</option>
                {sprints.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="issue-assignee"
                className="text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Assignee
              </label>
              <Select
                id="issue-assignee"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                disabled={isPending}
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

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="issue-due-date"
                className="text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Due Date
              </label>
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
            </div>
            <Input
              id="issue-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="issue-recurrence"
              className="text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Repeat
            </label>
            <Select
              id="issue-recurrence"
              value={recurrence}
              onChange={(e) =>
                setRecurrence(
                  e.target.value as NonNullable<CreateIssueInput["recurrence"]>
                )
              }
              disabled={isPending}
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

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Creating..." : "Create Task"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
