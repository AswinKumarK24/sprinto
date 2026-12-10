"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/actions/notifications";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { NotificationItem } from "@/types";

interface NotificationBellProps {
  initialNotifications: NotificationItem[];
}

export function NotificationBell({
  initialNotifications,
}: NotificationBellProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  const [optimisticItems, applyOptimistic] = React.useOptimistic(
    initialNotifications,
    (
      state: NotificationItem[],
      action: { type: "read_one"; id: string } | { type: "read_all" }
    ) => {
      if (action.type === "read_all") {
        return state.map((item) => ({ ...item, isRead: true }));
      }
      return state.map((item) =>
        item.id === action.id ? { ...item, isRead: true } : item
      );
    }
  );

  React.useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const unreadCount = optimisticItems.filter((n) => !n.isRead).length;

  const handleMarkAllRead = () => {
    React.startTransition(async () => {
      applyOptimistic({ type: "read_all" });
      await markAllNotificationsRead();
      router.refresh();
    });
  };

  const handleClickNotification = (item: NotificationItem) => {
    setOpen(false);
    if (!item.isRead) {
      React.startTransition(async () => {
        applyOptimistic({ type: "read_one", id: item.id });
        await markNotificationRead(item.id);
      });
    }
    router.push(item.link);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:text-[#A8A29E] dark:hover:bg-stone-900/70 dark:hover:text-[#FAFAF9]"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold tabular-nums text-stone-950 shadow-xs">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border border-stone-200 bg-white/95 shadow-2xl backdrop-blur-2xl dark:border-stone-800 dark:bg-[#161311]/95 sm:w-96">
          <div className="flex items-center justify-between border-b border-stone-100 px-4 py-2.5 dark:border-stone-800">
            <span className="text-xs font-semibold text-stone-900 dark:text-[#FAFAF9]">
              Notifications
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 transition-colors hover:text-amber-500 dark:text-amber-400"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all as read
              </button>
            )}
          </div>

          <div className="max-h-80 divide-y divide-stone-100 overflow-y-auto dark:divide-stone-800/80">
            {optimisticItems.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-stone-500 dark:text-[#A8A29E]">
                You&apos;re all caught up.
              </p>
            ) : (
              optimisticItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleClickNotification(item)}
                  className={cn(
                    "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-stone-50 dark:hover:bg-stone-900/60",
                    !item.isRead && "bg-amber-500/[0.04]"
                  )}
                >
                  <UserAvatar
                    name={item.actor?.name ?? "Sprinto"}
                    email={item.actor?.email}
                    size="xs"
                    className="mt-0.5"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs leading-snug text-stone-800 dark:text-stone-200">
                      {item.message}
                    </p>
                    <p className="mt-1 text-[11px] tabular-nums text-stone-400 dark:text-[#A8A29E]">
                      {formatRelativeTime(item.createdAt)}
                    </p>
                  </div>
                  {!item.isRead && (
                    <span
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-500"
                      aria-label="Unread"
                    />
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
