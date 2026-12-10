export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-64 rounded-lg bg-slate-200 dark:bg-slate-800" />
      <div className="h-24 rounded-xl bg-slate-200/80 dark:bg-slate-800/70" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="h-48 rounded-xl bg-slate-200/70 dark:bg-slate-800/60" />
        <div className="h-48 rounded-xl bg-slate-200/70 dark:bg-slate-800/60" />
        <div className="h-48 rounded-xl bg-slate-200/70 dark:bg-slate-800/60" />
      </div>
    </div>
  );
}
