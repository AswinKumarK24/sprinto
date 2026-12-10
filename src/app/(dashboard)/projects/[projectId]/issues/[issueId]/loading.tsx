export default function IssueDetailLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-5 w-44 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="h-80 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60" />
          <div className="h-48 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60" />
        </div>
        <div className="space-y-6">
          <div className="h-40 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60" />
          <div className="h-56 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60" />
        </div>
      </div>
    </div>
  );
}
