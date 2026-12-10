import type { IssuePriority, Role } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { cn, ROLE_META } from "@/lib/utils";

export function PriorityGlyph({
  priority,
  className,
}: {
  priority: IssuePriority;
  className?: string;
}) {
  switch (priority) {
    case "URGENT":
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className={cn("h-3.5 w-3.5 shrink-0", className)}
          aria-hidden="true"
        >
          <path
            d="M4.5 9.5L8 6l3.5 3.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M4.5 13L8 9.5 11.5 13"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="8" cy="3" r="1.1" fill="currentColor" />
        </svg>
      );
    case "HIGH":
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className={cn("h-3.5 w-3.5 shrink-0", className)}
          aria-hidden="true"
        >
          <rect x="2.5" y="9.5" width="2.5" height="4" rx="0.75" fill="currentColor" />
          <rect x="6.75" y="6.5" width="2.5" height="7" rx="0.75" fill="currentColor" />
          <rect x="11" y="3" width="2.5" height="10.5" rx="0.75" fill="currentColor" />
        </svg>
      );
    case "MEDIUM":
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className={cn("h-3.5 w-3.5 shrink-0", className)}
          aria-hidden="true"
        >
          <rect x="2.5" y="9.5" width="2.5" height="4" rx="0.75" fill="currentColor" />
          <rect x="6.75" y="6.5" width="2.5" height="7" rx="0.75" fill="currentColor" />
          <rect
            x="11"
            y="3"
            width="2.5"
            height="10.5"
            rx="0.75"
            fill="currentColor"
            fillOpacity="0.25"
          />
        </svg>
      );
    case "LOW":
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className={cn("h-3.5 w-3.5 shrink-0", className)}
          aria-hidden="true"
        >
          <path
            d="M4.5 6.5L8 10l3.5-3.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export function RoleGlyph({
  role,
  className,
}: {
  role: Role;
  className?: string;
}) {
  switch (role) {
    case "ADMIN":
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className={cn("h-3 w-3 shrink-0", className)}
          aria-hidden="true"
        >
          <path
            d="M8 1.75L13 4v3.75c0 3.1-2.1 5.65-5 6.5-2.9-.85-5-3.4-5-6.5V4l5-2.25Z"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M6.25 8.25L7.5 9.5l2.5-2.75"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "MEMBER":
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className={cn("h-3 w-3 shrink-0", className)}
          aria-hidden="true"
        >
          <circle
            cx="6.5"
            cy="5.25"
            r="2.25"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path
            d="M2.5 13c0-2 1.8-3.25 4-3.25"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M9.5 11.25L11 12.75l2.75-3"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "VIEWER":
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className={cn("h-3 w-3 shrink-0", className)}
          aria-hidden="true"
        >
          <path
            d="M1.75 8s2.25-4 6.25-4 6.25 4 6.25 4-2.25 4-6.25 4-6.25-4-6.25-4Z"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="8" cy="8" r="1.6" fill="currentColor" />
        </svg>
      );
  }
}

export function RoleBadge({
  role,
  viewOnlyLabel = false,
  className,
}: {
  role: Role;
  viewOnlyLabel?: boolean;
  className?: string;
}) {
  const label =
    viewOnlyLabel && role === "VIEWER" ? "View-only" : ROLE_META[role].label;

  return (
    <Badge className={cn("gap-1", ROLE_META[role].badgeClass, className)}>
      <RoleGlyph role={role} />
      <span>{label}</span>
    </Badge>
  );
}

export function ProjectMonogram({
  projectKey,
  className,
}: {
  projectKey: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex items-center justify-center overflow-hidden rounded-md border border-stone-200 bg-stone-100/90 px-2 py-0.5 font-mono text-xs font-semibold tabular-nums tracking-tight text-stone-700 dark:border-stone-700/80 dark:bg-stone-900/90 dark:text-stone-200",
        "bg-[repeating-linear-gradient(-45deg,transparent,transparent_4px,rgba(245,158,11,0.06)_4px,rgba(245,158,11,0.06)_5px)]",
        className
      )}
    >
      {projectKey}
    </span>
  );
}
