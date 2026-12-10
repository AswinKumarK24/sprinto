"use client";

import * as React from "react";
import { CheckCircle2, Play, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  completeSprint,
  createSprint,
  startSprint,
} from "@/actions/sprint";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { SprintSummary } from "@/types";

interface SprintManagerProps {
  projectId: string;
  sprints: SprintSummary[];
  canManage: boolean;
}

const SPRINT_STATUS_CLASS: Record<SprintSummary["status"], string> = {
  ACTIVE:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  PLANNED: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  COMPLETED:
    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
};

export function SprintManager({
  projectId,
  sprints,
  canManage,
}: SprintManagerProps) {
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [goal, setGoal] = React.useState("");
  const [isPending, startTransition] = React.useTransition();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await createSprint({
        projectId,
        name,
        goal: goal.trim() || null,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Phase created");
      setName("");
      setGoal("");
      setOpen(false);
    });
  };

  const handleStart = (sprintId: string) => {
    startTransition(async () => {
      const result = await startSprint({ sprintId });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Phase started");
    });
  };

  const handleComplete = (sprintId: string) => {
    startTransition(async () => {
      const result = await completeSprint({
        sprintId,
        moveUnfinishedToBacklog: true,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Phase completed; unfinished tasks moved to Upcoming");
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-stone-900 dark:text-[#FAFAF9]">
            Phases
          </h1>
          <p className="text-sm text-stone-500 dark:text-[#A8A29E]">
            Plan phases, track completion, and manage active phase scope.
          </p>
        </div>
        {canManage && (
          <Button
            type="button"
            onClick={() => setOpen(true)}
            title="Create a phase"
          >
            <Plus className="h-4 w-4" />
            New Phase
          </Button>
        )}
      </div>

      {sprints.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white/90 p-10 text-center text-sm text-stone-500 dark:border-stone-800 dark:bg-[#141210]/75 dark:text-[#A8A29E]">
          No phases created yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {sprints.map((sprint) => {
            const pct =
              sprint.issueCount > 0
                ? Math.round((sprint.doneCount / sprint.issueCount) * 100)
                : 0;

            return (
              <div
                key={sprint.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                      {sprint.name}
                    </h2>
                    <Badge className={cn(SPRINT_STATUS_CLASS[sprint.status])}>
                      {sprint.status}
                    </Badge>
                  </div>
                  {sprint.goal && (
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {sprint.goal}
                    </p>
                  )}
                  <div className="flex items-center gap-4 pt-1 text-xs tabular-nums text-stone-500 dark:text-[#A8A29E]">
                    <span>
                      {sprint.doneCount} / {sprint.issueCount} tasks done (
                      {pct}%)
                    </span>
                    {sprint.startDate && (
                      <span>
                        Started{" "}
                        {new Date(sprint.startDate).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>

                {canManage && (
                  <div className="flex shrink-0 items-center gap-2">
                    {sprint.status === "PLANNED" && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleStart(sprint.id)}
                        disabled={isPending}
                      >
                        <Play className="h-3.5 w-3.5" />
                        Start Phase
                      </Button>
                    )}
                    {sprint.status === "ACTIVE" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleComplete(sprint.id)}
                        disabled={isPending}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Complete Phase
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Create Phase"
        description="Plan a new phase for this project."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="sprint-name"
              className="text-sm font-medium text-stone-700 dark:text-stone-300"
            >
              Phase Name *
            </label>
            <Input
              id="sprint-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Phase 1 — Launch Prep"
              disabled={isPending}
              required
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="sprint-goal"
              className="text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Goal
            </label>
            <Textarea
              id="sprint-goal"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="What does the team aim to ship?"
              rows={2}
              disabled={isPending}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Creating..." : "Create Phase"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
