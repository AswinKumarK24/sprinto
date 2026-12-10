"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, LogOut, Settings } from "lucide-react";
import { signOutUser } from "@/actions/auth";
import { AccountSettingsDialog } from "@/components/features/auth/account-settings-dialog";
import { NotificationBell } from "@/components/features/layout/notification-bell";
import { ThemeToggle } from "@/components/features/layout/theme-toggle";
import { SprintoLogo } from "@/components/ui/sprinto-logo";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn, ROLE_META } from "@/lib/utils";
import type { NotificationItem, ProjectSummary, UserSummary } from "@/types";

interface TopHeaderProps {
  user: UserSummary;
  projects: ProjectSummary[];
  notifications?: NotificationItem[];
}

export function TopHeader({
  user,
  projects,
  notifications = [],
}: TopHeaderProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [accountOpen, setAccountOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  const activeProject = React.useMemo(() => {
    const match = pathname.match(/^\/projects\/([^/]+)/);
    const id = match?.[1];
    if (!id) return null;
    return projects.find((p) => p.id === id) ?? null;
  }, [pathname, projects]);

  const sectionLabel = React.useMemo(() => {
    if (!activeProject) return null;
    if (pathname.includes("/sprints") || pathname.includes("/phases")) {
      return "Phases";
    }
    if (pathname.includes("/activity")) return "Activity Log";
    if (pathname.includes("/issues/")) return "Task";
    return null;
  }, [pathname, activeProject]);

  React.useEffect(() => {
    if (!menuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [menuOpen]);

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-stone-200 bg-white/80 pl-14 pr-4 backdrop-blur-xl dark:border-stone-800/80 dark:bg-[#141210]/75 sm:px-6 lg:pl-6">
        {/* Mobile Logo */}
        <Link
          href="/"
          className="flex items-center gap-2 lg:hidden"
          aria-label="Sprinto home"
        >
          <SprintoLogo className="h-7 w-7" />
          <span className="text-sm font-semibold text-stone-900 dark:text-[#FAFAF9]">
            Sprinto
          </span>
        </Link>

        {/* Desktop Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="hidden items-center gap-1.5 text-sm lg:flex"
        >
          <Link
            href="/"
            prefetch={true}
            className={cn(
              "transition-colors",
              activeProject
                ? "text-stone-500 hover:text-stone-900 dark:text-[#A8A29E] dark:hover:text-[#FAFAF9]"
                : "font-medium text-stone-900 dark:text-[#FAFAF9]"
            )}
          >
            Projects
          </Link>
          {activeProject && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-stone-400 dark:text-stone-600" />
              <Link
                href={`/projects/${activeProject.id}`}
                prefetch={true}
                className={cn(
                  "font-medium transition-colors",
                  sectionLabel
                    ? "text-stone-500 hover:text-stone-900 dark:text-[#A8A29E] dark:hover:text-[#FAFAF9]"
                    : "text-stone-900 dark:text-[#FAFAF9]"
                )}
              >
                {activeProject.name}
              </Link>
            </>
          )}
          {sectionLabel && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-stone-400 dark:text-stone-600" />
              <span className="font-medium text-stone-900 dark:text-[#FAFAF9]">
                {sectionLabel}
              </span>
            </>
          )}
        </nav>

        {/* Right Controls: Notifications + Theme Toggle + User Avatar */}
        <div className="ml-auto flex items-center gap-2">
          <NotificationBell initialNotifications={notifications} />
          <ThemeToggle />

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="User menu"
              aria-expanded={menuOpen}
              className="rounded-full transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50"
            >
              <UserAvatar name={user.name} email={user.email} size="sm" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-xl border border-stone-200 bg-white/95 p-1.5 shadow-xl backdrop-blur-2xl dark:border-stone-800 dark:bg-[#161311]/95">
                <div className="border-b border-stone-100 px-2.5 py-2 dark:border-stone-800">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium text-stone-900 dark:text-[#FAFAF9]">
                      {user.name}
                    </p>
                    {activeProject && (
                      <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                        {ROLE_META[activeProject.role].label}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-stone-500 dark:text-[#A8A29E]">
                    {user.email}
                  </p>
                </div>
                <div className="space-y-0.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setAccountOpen(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-900"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    Account Settings
                  </button>
                  <form action={signOutUser}>
                    <button
                      type="submit"
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign out
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <AccountSettingsDialog
        user={user}
        open={accountOpen}
        onOpenChange={setAccountOpen}
      />
    </>
  );
}
