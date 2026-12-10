export default function ActivityLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-40 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-80 rounded bg-slate-200/80 dark:bg-slate-800/70" />
      </div>
      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/60">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-14 px-5 py-3.5" />
        ))}
      </div>
    </div>
  );
}
