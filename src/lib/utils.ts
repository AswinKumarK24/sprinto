import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { IssuePriority, Role } from "@prisma/client";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export const ISSUE_PRIORITY_META: Record<
  IssuePriority,
  { label: string; badgeClass: string }
> = {
  LOW: {
    label: "Low",
    badgeClass:
      "bg-stone-100 text-stone-600 dark:bg-stone-900 dark:text-stone-400",
  },
  MEDIUM: {
    label: "Medium",
    badgeClass:
      "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  },
  HIGH: {
    label: "High",
    badgeClass:
      "bg-orange-100/80 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300",
  },
  URGENT: {
    label: "Urgent",
    badgeClass:
      "bg-red-100/80 text-red-800 dark:bg-red-950/50 dark:text-red-300",
  },
};

export const ROLE_META: Record<Role, { label: string; badgeClass: string }> = {
  ADMIN: {
    label: "Admin",
    badgeClass:
      "border border-amber-500/30 bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
  MEMBER: {
    label: "Member",
    badgeClass:
      "border border-stone-200 bg-stone-100 text-stone-700 dark:border-stone-700/60 dark:bg-stone-800/80 dark:text-stone-300",
  },
  VIEWER: {
    label: "Viewer",
    badgeClass:
      "border border-stone-200/70 bg-stone-100/70 text-stone-500 dark:border-stone-800 dark:bg-stone-900/70 dark:text-stone-400",
  },
};
