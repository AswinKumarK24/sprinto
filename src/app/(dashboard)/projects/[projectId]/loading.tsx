export default function ProjectBoardLoading() {
  return (
    <div className="space-y-5 animate-pulse">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="h-6 w-12 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-7 w-56 rounded bg-slate-200 dark:bg-slate-800" />
          </div>
          <div className="h-4 w-80 rounded bg-slate-200/80 dark:bg-slate-800/70" />
        </div>
        <div className="h-9 w-28 rounded-md bg-slate-200 dark:bg-slate-800" />
      </div>

      {/* FilterBar skeleton */}
      <div className="h-24 rounded-xl border border-slate-200 bg-white/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/50" />

      {/* 5-column Kanban skeleton */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, colIdx) => (
          <div
            key={colIdx}
            className="flex min-h-[420px] flex-col gap-3 rounded-xl border border-slate-200 bg-slate-100/60 p-3 dark:border-slate-800 dark:bg-slate-900/40"
          >
            <div className="flex items-center justify-between">
              <div className="h-4 w-20 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-5 w-6 rounded-full bg-slate-200 dark:bg-slate-800" />
            </div>
            <div className="h-24 rounded-lg bg-white dark:bg-slate-950" />
            <div className="h-24 rounded-lg bg-white dark:bg-slate-950" />
          </div>
        ))}
      </div>
    </div>
  );
}
