"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { createProject } from "@/actions/project";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  WORKFLOW_TEMPLATE_LIST,
  type WorkflowTemplateId,
} from "@/lib/workflow-templates";

interface CreateProjectDialogProps {
  triggerLabel?: string;
  triggerVariant?: "default" | "outline" | "ghost";
  triggerSize?: "default" | "sm" | "icon";
  triggerClassName?: string;
  onSuccess?: () => void;
}

function suggestKey(name: string): string {
  const letters = name
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (letters.length === 0) return "";
  if (letters.length === 1) {
    return (letters[0] ?? "").slice(0, 4);
  }
  return letters
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 5);
}

export function CreateProjectDialog({
  triggerLabel = "New Project",
  triggerVariant = "default",
  triggerSize = "default",
  triggerClassName,
  onSuccess,
}: CreateProjectDialogProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const [name, setName] = React.useState("");
  const [key, setKey] = React.useState("");
  const [keyTouched, setKeyTouched] = React.useState(false);
  const [description, setDescription] = React.useState("");
  const [template, setTemplate] =
    React.useState<WorkflowTemplateId>("ENGINEERING");
  const [error, setError] = React.useState<string | null>(null);

  const handleNameChange = (value: string) => {
    setName(value);
    if (!keyTouched) {
      setKey(suggestKey(value));
    }
  };

  const resetForm = () => {
    setName("");
    setKey("");
    setKeyTouched(false);
    setDescription("");
    setTemplate("ENGINEERING");
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await createProject({
        name,
        key: key.toUpperCase(),
        description: description || undefined,
        template,
      });

      if (!result.success) {
        setError(result.error);
        return;
      }

      toast.success("Project created");
      setOpen(false);
      resetForm();
      onSuccess?.();
      router.push(`/projects/${result.data.projectId}`);
      router.refresh();
    });
  };

  return (
    <>
      <Button
        type="button"
        variant={triggerVariant}
        size={triggerSize}
        onClick={() => setOpen(true)}
        className={cn(triggerClassName)}
      >
        <Plus className="h-4 w-4" />
        {triggerSize !== "icon" && <span>{triggerLabel}</span>}
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) resetForm();
        }}
        title="Create Project"
        description="Choose a workflow template to start organizing tasks and phases."
        className="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="project-name"
                className="block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Project Name
              </label>
              <Input
                id="project-name"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Core Platform"
                required
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="project-key"
                className="block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Project Code
              </label>
              <Input
                id="project-key"
                value={key}
                onChange={(e) => {
                  setKeyTouched(true);
                  setKey(
                    e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
                  );
                }}
                placeholder="e.g. CORE"
                maxLength={6}
                required
                className="font-mono uppercase"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="project-description"
              className="block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Description <span className="text-stone-400">(optional)</span>
            </label>
            <Input
              id="project-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of what this project tracks"
              maxLength={240}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
              Workflow Template
            </label>
            <div className="grid gap-2 sm:grid-cols-2">
              {WORKFLOW_TEMPLATE_LIST.map((tpl) => {
                const selected = template === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplate(tpl.id)}
                    className={cn(
                      "rounded-lg border p-3 text-left transition-all",
                      selected
                        ? "border-amber-500/70 bg-amber-500/10 ring-1 ring-amber-500/40"
                        : "border-stone-200 bg-white/60 hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900/50 dark:hover:border-stone-700"
                    )}
                  >
                    <p className="text-xs font-semibold text-stone-900 dark:text-[#FAFAF9]">
                      {tpl.label}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-stone-500 dark:text-[#A8A29E]">
                      {tpl.description}
                    </p>
                  </button>
                );
              })}
            </div>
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
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Project
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
