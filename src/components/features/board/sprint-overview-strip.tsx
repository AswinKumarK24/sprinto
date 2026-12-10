import { CheckCircle2, Clock, Layers, Zap } from "lucide-react";
import type { IssueListItem, SprintSummary } from "@/types";

interface SprintOverviewStripProps {
  issues: IssueListItem[];
  totalIssues: number;
  sprints: SprintSummary[];
}

export function SprintOverviewStrip({
  issues,
  totalIssues,
  sprints,
}: SprintOverviewStripProps) {
  const activeSprint = sprints.find((s) => s.status === "ACTIVE");
  const inProgressCount = issues.filter(
    (i) => !i.column.isCompleted
  ).length;
  const doneCount = issues.filter((i) => i.column.isCompleted).length;
  const completionPct =
    issues.length > 0 ? Math.round((doneCount / issues.length) * 100) : 0;

  return (
    <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 dark:border-white/[0.08] dark:bg-[#111114]">
      <div className="flex items-center gap-2 pr-2 text-xs">
        <Layers className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
        <span className="text-slate-500 dark:text-zinc-400">Active Phase:</span>
        <span className="font-medium text-slate-900 dark:text-zinc-100">
          {activeSprint ? activeSprint.name : "No active phase"}
        </span>
      </div>

      <span className="hidden h-4 w-px bg-slate-200 dark:bg-white/[0.08] sm:block" />

      <div className="flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 text-xs dark:bg-white/[0.04]">
        <Zap className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
        <span className="text-slate-500 dark:text-zinc-400">Total:</span>
        <span className="font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
          {totalIssues}
        </span>
      </div>

      <div className="flex items-center gap-1.5 rounded-md bg-amber-50 px-2.5 py-1 text-xs dark:bg-amber-500/10">
        <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
        <span className="text-amber-700 dark:text-amber-300">In Progress:</span>
        <span className="font-semibold tabular-nums text-amber-800 dark:text-amber-200">
          {inProgressCount}
        </span>
      </div>

      <div className="ml-auto flex items-center gap-2.5 text-xs">
        <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span className="font-semibold tabular-nums">{completionPct}%</span>
          <span className="hidden text-slate-500 dark:text-zinc-400 sm:inline">
            completed
          </span>
        </div>
        <div
          className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200 dark:bg-white/[0.08]"
          role="progressbar"
          aria-valuenow={completionPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Phase completion percentage"
        >
          <div
            className="h-full rounded-full bg-emerald-500 transition-all"
            style={{ width: `${completionPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
