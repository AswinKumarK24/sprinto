"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Loader2,
  Plus,
  Settings,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { deleteProject, updateProject } from "@/actions/project";
import {
  createWorkItemType,
  createWorkflowColumn,
  deleteWorkItemType,
  deleteWorkflowColumn,
  moveWorkflowColumn,
  updateWorkflowColumn,
} from "@/actions/workflow";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type {
  ProjectSummary,
  WorkItemTypeSummary,
  WorkflowColumnSummary,
} from "@/types";

interface EditProjectDialogProps {
  project: ProjectSummary;
  columns?: WorkflowColumnSummary[];
  itemTypes?: WorkItemTypeSummary[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  showTrigger?: boolean;
}

const COLOR_PRESETS = [
  "#78716C",
  "#A8A29E",
  "#F59E0B",
  "#EA580C",
  "#10B981",
  "#EF4444",
];

export function EditProjectDialog({
  project,
  columns = [],
  itemTypes = [],
  open: controlledOpen,
  onOpenChange,
  showTrigger = true,
}: EditProjectDialogProps) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = React.useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  const [tab, setTab] = React.useState<"general" | "workflow">("general");
  const [isPending, startTransition] = React.useTransition();
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [name, setName] = React.useState(project.name);
  const [key, setKey] = React.useState(project.key);
  const [description, setDescription] = React.useState(
    project.description ?? ""
  );
  const [error, setError] = React.useState<string | null>(null);

  // Workflow tab state
  const [newColName, setNewColName] = React.useState("");
  const [newColColor, setNewColColor] = React.useState("#F59E0B");
  const [newColCompleted, setNewColCompleted] = React.useState(false);
  const [newTypeName, setNewTypeName] = React.useState("");
  const [newTypeColor, setNewTypeColor] = React.useState("#F59E0B");
  const [migrateFromColId, setMigrateFromColId] = React.useState<string | null>(
    null
  );
  const [migrateTargetColId, setMigrateTargetColId] = React.useState("");

  React.useEffect(() => {
    if (open) {
      setName(project.name);
      setKey(project.key);
      setDescription(project.description ?? "");
      setConfirmDelete(false);
      setError(null);
      setMigrateFromColId(null);
      setMigrateTargetColId("");
    }
  }, [open, project]);

  const isAdmin = project.role === "ADMIN";
  const hasWorkflowData = columns.length > 0 || itemTypes.length > 0;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await updateProject({
        projectId: project.id,
        name,
        key: key.toUpperCase(),
        description: description || undefined,
      });

      if (!result.success) {
        setError(result.error);
        return;
      }

      toast.success("Project updated");
      setOpen(false);
      router.refresh();
    });
  };

  const handleDelete = () => {
    setError(null);
    startTransition(async () => {
      const result = await deleteProject(project.id);
      if (!result.success) {
        setError(result.error);
        return;
      }

      toast.success("Project deleted");
      setOpen(false);
      router.push("/");
      router.refresh();
    });
  };

  const handleAddColumn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    setError(null);

    startTransition(async () => {
      const result = await createWorkflowColumn({
        projectId: project.id,
        name: newColName.trim(),
        color: newColColor,
        isCompleted: newColCompleted,
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setNewColName("");
      setNewColCompleted(false);
      toast.success("Stage added");
      router.refresh();
    });
  };

  const handleRenameColumn = (col: WorkflowColumnSummary, nextName: string) => {
    const trimmed = nextName.trim();
    if (!trimmed || trimmed === col.name) return;
    startTransition(async () => {
      const res = await updateWorkflowColumn({
        projectId: project.id,
        columnId: col.id,
        name: trimmed,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  };

  const handleToggleCompleted = (col: WorkflowColumnSummary) => {
    startTransition(async () => {
      const res = await updateWorkflowColumn({
        projectId: project.id,
        columnId: col.id,
        isCompleted: !col.isCompleted,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  };

  const handleCycleColor = (col: WorkflowColumnSummary) => {
    const idx = COLOR_PRESETS.indexOf(col.color);
    const nextColor = COLOR_PRESETS[(idx + 1) % COLOR_PRESETS.length] ?? "#78716C";
    startTransition(async () => {
      const res = await updateWorkflowColumn({
        projectId: project.id,
        columnId: col.id,
        color: nextColor,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  };

  const handleMoveColumn = (columnId: string, direction: "up" | "down") => {
    startTransition(async () => {
      const res = await moveWorkflowColumn({
        projectId: project.id,
        columnId,
        direction,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  };

  const handleDeleteColumn = (col: WorkflowColumnSummary) => {
    setError(null);
    const count = col.taskCount ?? 0;
    if (count > 0 && migrateFromColId !== col.id) {
      const fallbackTarget = columns.find((c) => c.id !== col.id)?.id ?? "";
      setMigrateFromColId(col.id);
      setMigrateTargetColId(fallbackTarget);
      return;
    }

    startTransition(async () => {
      const res = await deleteWorkflowColumn({
        projectId: project.id,
        columnId: col.id,
        targetColumnId: count > 0 ? migrateTargetColId : undefined,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      setMigrateFromColId(null);
      toast.success("Stage removed");
      router.refresh();
    });
  };

  const handleAddType = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTypeName.trim()) return;
    setError(null);
    startTransition(async () => {
      const res = await createWorkItemType({
        projectId: project.id,
        name: newTypeName.trim(),
        color: newTypeColor,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      setNewTypeName("");
      toast.success("Type added");
      router.refresh();
    });
  };

  const handleDeleteType = (typeId: string) => {
    startTransition(async () => {
      const res = await deleteWorkItemType({
        projectId: project.id,
        typeId,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      toast.success("Type removed");
      router.refresh();
    });
  };

  return (
    <>
      {showTrigger && isAdmin && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          className="h-9 gap-1.5"
        >
          <Settings className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Project Settings</span>
        </Button>
      )}

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Project Settings"
        description="Manage project details, workflow stages, and task types."
        className="max-w-xl"
      >
        {isAdmin && hasWorkflowData && (
          <div className="mb-4 flex gap-1 rounded-lg border border-stone-200 bg-stone-100/80 p-1 dark:border-stone-800 dark:bg-stone-900/60">
            <button
              type="button"
              onClick={() => {
                setTab("general");
                setError(null);
              }}
              className={cn(
                "flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                tab === "general"
                  ? "bg-white text-stone-900 shadow-xs dark:bg-[#161311] dark:text-[#FAFAF9]"
                  : "text-stone-500 hover:text-stone-900 dark:text-[#A8A29E] dark:hover:text-[#FAFAF9]"
              )}
            >
              General
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("workflow");
                setError(null);
              }}
              className={cn(
                "flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                tab === "workflow"
                  ? "bg-white text-stone-900 shadow-xs dark:bg-[#161311] dark:text-[#FAFAF9]"
                  : "text-stone-500 hover:text-stone-900 dark:text-[#A8A29E] dark:hover:text-[#FAFAF9]"
              )}
            >
              Workflow
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {tab === "general" ? (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="edit-project-name"
                className="block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Project Name
              </label>
              <Input
                id="edit-project-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={!isAdmin || isPending}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-project-key"
                className="block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Project Code
              </label>
              <Input
                id="edit-project-key"
                value={key}
                onChange={(e) =>
                  setKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
                }
                maxLength={6}
                disabled={!isAdmin || isPending}
                required
                className="font-mono uppercase"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-project-description"
                className="block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Description
              </label>
              <Input
                id="edit-project-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={240}
                disabled={!isAdmin || isPending}
                placeholder="Short project summary"
              />
            </div>

            {isAdmin && (
              <div className="flex items-center justify-between gap-2 pt-2">
                {!confirmDelete ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmDelete(true)}
                    disabled={isPending}
                    className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Project
                  </Button>
                ) : (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={handleDelete}
                      disabled={isPending}
                    >
                      Confirm Delete
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmDelete(false)}
                      disabled={isPending}
                    >
                      Cancel
                    </Button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen(false)}
                    disabled={isPending}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isPending}>
                    {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save Changes
                  </Button>
                </div>
              </div>
            )}
          </form>
        ) : (
          <div className="max-h-[65vh] space-y-5 overflow-y-auto pr-1">
            {/* Workflow Stages */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-[#A8A29E]">
                Workflow Stages
              </h3>
              <div className="space-y-1.5">
                {columns.map((col, idx) => (
                  <div
                    key={col.id}
                    className="space-y-2 rounded-lg border border-stone-200 bg-stone-50/70 p-2 dark:border-stone-800 dark:bg-stone-900/50"
                  >
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCycleColor(col)}
                        disabled={isPending}
                        title="Cycle stage color"
                        className="h-4 w-4 shrink-0 rounded-full border border-white/20"
                        style={{ backgroundColor: col.color }}
                      />
                      <Input
                        defaultValue={col.name}
                        onBlur={(e) => handleRenameColumn(col, e.target.value)}
                        disabled={isPending}
                        className="h-7 flex-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleToggleCompleted(col)}
                        disabled={isPending}
                        title="Counts as completed"
                        className={cn(
                          "inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors",
                          col.isCompleted
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "border-stone-200 bg-white text-stone-500 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-400"
                        )}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Done
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveColumn(col.id, "up")}
                        disabled={isPending || idx === 0}
                        aria-label="Move stage up"
                        className="rounded p-1 text-stone-400 hover:bg-stone-200/60 disabled:opacity-30 dark:hover:bg-stone-800"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveColumn(col.id, "down")}
                        disabled={isPending || idx === columns.length - 1}
                        aria-label="Move stage down"
                        className="rounded p-1 text-stone-400 hover:bg-stone-200/60 disabled:opacity-30 dark:hover:bg-stone-800"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteColumn(col)}
                        disabled={isPending || columns.length <= 1}
                        aria-label={`Delete ${col.name}`}
                        className="rounded p-1 text-stone-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {migrateFromColId === col.id && (
                      <div className="flex flex-wrap items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-xs">
                        <span className="text-amber-800 dark:text-amber-300">
                          Move {col.taskCount} task(s) to:
                        </span>
                        <select
                          value={migrateTargetColId}
                          onChange={(e) => setMigrateTargetColId(e.target.value)}
                          className="h-7 rounded border border-stone-300 bg-white px-2 text-xs dark:border-stone-700 dark:bg-stone-900"
                        >
                          {columns
                            .filter((c) => c.id !== col.id)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                        </select>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDeleteColumn(col)}
                          disabled={isPending}
                          className="h-7 px-2 text-xs"
                        >
                          Move & Delete
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setMigrateFromColId(null)}
                          className="h-7 px-2 text-xs"
                        >
                          Cancel
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddColumn} className="flex items-center gap-2">
                <Input
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="New stage name..."
                  className="h-8 flex-1 text-xs"
                />
                <input
                  type="color"
                  value={newColColor}
                  onChange={(e) => setNewColColor(e.target.value)}
                  aria-label="Stage color"
                  className="h-8 w-8 cursor-pointer rounded border border-stone-200 bg-transparent p-0.5 dark:border-stone-800"
                />
                <label className="flex items-center gap-1 text-[11px] text-stone-600 dark:text-stone-400">
                  <input
                    type="checkbox"
                    checked={newColCompleted}
                    onChange={(e) => setNewColCompleted(e.target.checked)}
                    className="rounded border-stone-300 text-amber-600"
                  />
                  Done
                </label>
                <Button type="submit" size="sm" disabled={isPending} className="h-8">
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </Button>
              </form>
            </div>

            {/* Task Types */}
            <div className="space-y-2.5 border-t border-stone-200 pt-4 dark:border-stone-800">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-[#A8A29E]">
                Task Types
              </h3>
              <div className="flex flex-wrap gap-2">
                {itemTypes.map((t) => (
                  <span
                    key={t.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-800 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: t.color }}
                    />
                    {t.name}
                    <button
                      type="button"
                      onClick={() => handleDeleteType(t.id)}
                      disabled={isPending}
                      aria-label={`Remove ${t.name}`}
                      className="ml-0.5 text-stone-400 hover:text-red-500"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>

              <form onSubmit={handleAddType} className="flex items-center gap-2">
                <Input
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  placeholder="New type (e.g. Campaign)..."
                  className="h-8 flex-1 text-xs"
                />
                <input
                  type="color"
                  value={newTypeColor}
                  onChange={(e) => setNewTypeColor(e.target.value)}
                  aria-label="Type color"
                  className="h-8 w-8 cursor-pointer rounded border border-stone-200 bg-transparent p-0.5 dark:border-stone-800"
                />
                <Button type="submit" size="sm" disabled={isPending} className="h-8">
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </Button>
              </form>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
