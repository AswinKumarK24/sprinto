"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  FolderKanban,
  Layers,
  LayoutGrid,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { signOutUser } from "@/actions/auth";
import { AccountSettingsDialog } from "@/components/features/auth/account-settings-dialog";
import { CreateProjectDialog } from "@/components/features/projects/create-project-dialog";
import { Button } from "@/components/ui/button";
import { SprintoLogo } from "@/components/ui/sprinto-logo";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";
import type { ProjectSummary, UserSummary } from "@/types";

interface AppSidebarProps {
  user: UserSummary;
  projects: ProjectSummary[];
}

const PROJECT_DOT_COLORS = [
  "bg-amber-500",
  "bg-orange-500",
  "bg-emerald-500",
  "bg-stone-400",
  "bg-rose-500",
];

export function AppSidebar({ user, projects }: AppSidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [accountOpen, setAccountOpen] = React.useState(false);

  const activeProjectId = React.useMemo(() => {
    const match = pathname.match(/^\/projects\/([^/]+)/);
    return match?.[1] ?? projects[0]?.id ?? null;
  }, [pathname, projects]);

  const isHome = pathname === "/";

  const activeNavClass =
    "border-l-2 border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-400";
  const idleNavClass =
    "text-stone-600 hover:bg-stone-100 dark:text-[#A8A29E] dark:hover:bg-stone-900/60 dark:hover:text-[#FAFAF9]";

  const navContent = (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-5">
        {/* Brand */}
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg px-2 py-1 transition-opacity hover:opacity-90"
          onClick={() => setMobileOpen(false)}
        >
          <SprintoLogo />
          <p className="text-sm font-semibold tracking-tight text-stone-900 dark:text-[#FAFAF9]">
            Sprinto
          </p>
        </Link>

        {/* Top-Level Navigation */}
        <div className="space-y-1">
          <Link
            href="/"
            prefetch={true}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
              isHome ? activeNavClass : idleNavClass
            )}
          >
            <LayoutGrid className="h-4 w-4 shrink-0" />
            All Projects
          </Link>
        </div>

        {/* Context-Aware Workspace Nav */}
        {activeProjectId && (
          <div className="space-y-1">
            <p className="px-2 text-[11px] font-medium uppercase tracking-wider text-stone-400 dark:text-[#A8A29E]">
              Workspace
            </p>
            <Link
              href={`/projects/${activeProjectId}`}
              prefetch={true}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                pathname === `/projects/${activeProjectId}` ||
                  pathname.startsWith(`/projects/${activeProjectId}/issues`)
                  ? activeNavClass
                  : idleNavClass
              )}
            >
              <FolderKanban className="h-4 w-4 shrink-0" />
              Tasks & Board
            </Link>
            <Link
              href={`/projects/${activeProjectId}/sprints`}
              prefetch={true}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                pathname.startsWith(`/projects/${activeProjectId}/sprints`) ||
                  pathname.startsWith(`/projects/${activeProjectId}/phases`)
                  ? activeNavClass
                  : idleNavClass
              )}
            >
              <Layers className="h-4 w-4 shrink-0" />
              Phases & Upcoming
            </Link>
            <Link
              href={`/projects/${activeProjectId}/activity`}
              prefetch={true}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                pathname.startsWith(`/projects/${activeProjectId}/activity`)
                  ? activeNavClass
                  : idleNavClass
              )}
            >
              <Activity className="h-4 w-4 shrink-0" />
              Activity Log
            </Link>
          </div>
        )}

        {/* Projects List */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-stone-400 dark:text-[#A8A29E]">
              Projects
            </p>
            <CreateProjectDialog
              triggerVariant="ghost"
              triggerSize="icon"
              triggerClassName="h-6 w-6 text-stone-400 hover:text-stone-900 dark:text-[#A8A29E] dark:hover:text-[#FAFAF9]"
              onSuccess={() => setMobileOpen(false)}
            />
          </div>

          {projects.length === 0 ? (
            <p className="px-2.5 py-2 text-xs text-stone-500 dark:text-[#A8A29E]/75">
              No projects yet
            </p>
          ) : (
            projects.map((project, idx) => {
              const isActive =
                !isHome &&
                pathname.startsWith(`/projects/${project.id}`);
              const dotColor =
                PROJECT_DOT_COLORS[idx % PROJECT_DOT_COLORS.length] ??
                "bg-amber-500";
              return (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}`}
                  prefetch={true}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                    isActive
                      ? "bg-stone-100 font-medium text-stone-900 dark:bg-stone-900 dark:text-[#FAFAF9]"
                      : idleNavClass
                  )}
                >
                  <span
                    className={cn("h-2 w-2 shrink-0 rounded-full", dotColor)}
                    aria-hidden="true"
                  />
                  <span className="truncate">{project.name}</span>
                </Link>
              );
            })
          )}
        </div>
      </div>

      {/* User Profile Footer */}
      <div className="border-t border-stone-200 pt-3 dark:border-stone-800/80">
        <div className="flex items-center gap-2 rounded-lg px-1 py-1">
          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:hover:bg-stone-900/60"
            title="Account Settings"
          >
            <UserAvatar name={user.name} email={user.email} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-stone-900 dark:text-[#FAFAF9]">
                {user.name}
              </p>
              <p className="truncate text-[11px] text-stone-500 dark:text-[#A8A29E]">
                {user.email}
              </p>
            </div>
          </button>
          <form action={signOutUser}>
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              title="Sign out"
              aria-label="Sign out"
              className="h-7 w-7 text-stone-400 hover:text-stone-700 dark:text-stone-500 dark:hover:text-stone-200"
            >
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Menu Trigger */}
      <div className="fixed left-3 top-2.5 z-40 lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={mobileOpen}
        >
          <Menu className="h-5 w-5" />
        </Button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 flex-col border-r border-stone-200 bg-white/90 p-4 backdrop-blur-xl dark:border-stone-800/80 dark:bg-[#141210]/90">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-md p-1 text-stone-400 hover:bg-stone-100 dark:hover:bg-white/[0.06]"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-stone-200 bg-white/80 p-4 backdrop-blur-xl dark:border-stone-800/80 dark:bg-[#141210]/75 lg:flex lg:flex-col">
        {navContent}
      </aside>

      <AccountSettingsDialog
        user={user}
        open={accountOpen}
        onOpenChange={setAccountOpen}
      />
    </>
  );
}
