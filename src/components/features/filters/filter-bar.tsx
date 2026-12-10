"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Calendar,
  Check,
  ChevronDown,
  Flame,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
  User,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ISSUE_PRIORITIES,
  type IssueFilterInput,
} from "@/lib/validations";
import { cn, ISSUE_PRIORITY_META } from "@/lib/utils";
import type {
  SprintSummary,
  UserSummary,
  WorkItemTypeSummary,
  WorkflowColumnSummary,
} from "@/types";

interface FilterChipOption {
  value: string;
  label: string;
}

interface FilterDropdownProps {
  label: string;
  icon: React.ReactNode;
  value: string;
  options: FilterChipOption[];
  onChange: (value: string | null) => void;
}

function FilterDropdown({
  label,
  icon,
  value,
  options,
  onChange,
}: FilterDropdownProps) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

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

  const activeOption = options.find((o) => o.value === value);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors",
          activeOption && value
            ? "border-amber-500/40 bg-amber-50/80 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200"
            : "border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900 dark:border-stone-800/80 dark:bg-[#141210] dark:text-[#A8A29E] dark:hover:border-stone-700 dark:hover:text-[#FAFAF9]"
        )}
      >
        <span className="shrink-0 opacity-75">{icon}</span>
        <span className="max-w-[120px] truncate">
          {activeOption ? activeOption.label : label}
        </span>
        <ChevronDown className="h-3 w-3 opacity-60" />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute left-0 z-40 mt-1.5 min-w-[180px] rounded-lg border border-stone-200 bg-white/95 p-1 shadow-lg backdrop-blur-md dark:border-stone-800/80 dark:bg-[#141210]/95"
        >
          <button
            type="button"
            onClick={() => {
              onChange(null);
              setOpen(false);
            }}
            className={cn(
              "flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors",
              !value
                ? "bg-slate-100 font-medium text-slate-900 dark:bg-zinc-900 dark:text-zinc-100"
                : "text-slate-600 hover:bg-slate-50 dark:text-zinc-400 dark:hover:bg-zinc-900/60"
            )}
          >
            <span>All {label}</span>
            {!value && <Check className="h-3.5 w-3.5 text-slate-700 dark:text-zinc-300" />}
          </button>
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors",
                  isSelected
                    ? "bg-slate-100 font-medium text-slate-900 dark:bg-zinc-900 dark:text-zinc-100"
                    : "text-slate-600 hover:bg-slate-50 dark:text-zinc-400 dark:hover:bg-zinc-900/60"
                )}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-slate-700 dark:text-zinc-300" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface FilterBarProps {
  filters: IssueFilterInput;
  columns: WorkflowColumnSummary[];
  itemTypes: WorkItemTypeSummary[];
  sprints: SprintSummary[];
  members: UserSummary[];
}

export function FilterBar({
  filters,
  columns,
  itemTypes,
  sprints,
  members,
}: FilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [searchValue, setSearchValue] = React.useState(filters.q);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const moreRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setSearchValue(filters.q);
  }, [filters.q]);

  React.useEffect(() => {
    if (!moreOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      window.removeEventListener("keydown", handleKey);
    };
  }, [moreOpen]);

  const updateParam = React.useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (!value) {
          params.delete(key);
        } else {
          params.set(key, value);
        }
      }
      if (!("page" in updates)) {
        params.delete("page");
      }
      const query = params.toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  React.useEffect(() => {
    if (searchValue === filters.q) return;
    const timer = setTimeout(() => {
      updateParam({ q: searchValue.trim() || null });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchValue, filters.q, updateParam]);

  const secondaryFilterCount = [
    filters.columnId,
    filters.typeId,
    filters.sprintId,
  ].filter(Boolean).length;

  const hasActiveFilters = Boolean(
    filters.q ||
      filters.columnId ||
      filters.priority ||
      filters.typeId ||
      filters.sprintId ||
      filters.assigneeId
  );

  const clearAllFilters = () => {
    setSearchValue("");
    const params = new URLSearchParams();
    if (filters.view !== "kanban") {
      params.set("view", filters.view);
    }
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Search Input */}
      <div className="relative min-w-[200px] flex-1">
        <Search
          className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400 dark:text-zinc-500"
          aria-hidden="true"
        />
        <Input
          data-sprinto-search
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          placeholder="Search tasks..."
          aria-label="Search tasks"
          className="h-9 border-stone-200 bg-white pl-9 pr-8 dark:border-stone-800/80 dark:bg-[#141210]"
        />
        {searchValue && (
          <button
            type="button"
            onClick={() => {
              setSearchValue("");
              updateParam({ q: null });
            }}
            className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Primary Filters: Priority + Assignee */}
      <FilterDropdown
        label="Priority"
        icon={<Flame className="h-3.5 w-3.5" />}
        value={filters.priority ?? ""}
        options={ISSUE_PRIORITIES.map((p) => ({
          value: p,
          label: ISSUE_PRIORITY_META[p].label,
        }))}
        onChange={(val) => updateParam({ priority: val })}
      />

      <FilterDropdown
        label="Assignee"
        icon={<User className="h-3.5 w-3.5" />}
        value={filters.assigneeId ?? ""}
        options={[
          { value: "unassigned", label: "Unassigned" },
          ...members.map((m) => ({
            value: m.id,
            label: m.name,
          })),
        ]}
        onChange={(val) => updateParam({ assigneeId: val })}
      />

      {/* More Filters Popover: Status, Type, Sprint, Sort */}
      <div className="relative" ref={moreRef}>
        <button
          type="button"
          onClick={() => setMoreOpen((prev) => !prev)}
          aria-expanded={moreOpen}
          className={cn(
            "inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors",
            secondaryFilterCount > 0
              ? "border-slate-300 bg-slate-100 text-slate-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:text-zinc-200"
          )}
        >
          <SlidersHorizontal className="h-3.5 w-3.5 opacity-75" />
          <span>More Filters</span>
          {secondaryFilterCount > 0 && (
            <span className="ml-0.5 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-800 dark:bg-zinc-800 dark:text-zinc-200">
              {secondaryFilterCount}
            </span>
          )}
        </button>

        {moreOpen && (
          <div className="absolute right-0 z-40 mt-1.5 w-64 space-y-3 rounded-lg border border-slate-200 bg-white p-3 shadow-lg dark:border-zinc-800 dark:bg-zinc-950 sm:left-0 sm:right-auto">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Stage
              </label>
              <select
                value={filters.columnId ?? ""}
                onChange={(e) =>
                  updateParam({ columnId: e.target.value || null })
                }
                className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <option value="">All Stages</option>
                {columns.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Type
              </label>
              <select
                value={filters.typeId ?? ""}
                onChange={(e) =>
                  updateParam({ typeId: e.target.value || null })
                }
                className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <option value="">All Types</option>
                {itemTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Phase
              </label>
              <select
                value={filters.sprintId ?? ""}
                onChange={(e) =>
                  updateParam({ sprintId: e.target.value || null })
                }
                className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <option value="">All Phases</option>
                <option value="backlog">Upcoming (Unscheduled)</option>
                {sprints.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Sort By
              </label>
              <select
                value={`${filters.sort}:${filters.order}`}
                onChange={(e) => {
                  const [sort, order] = e.target.value.split(":");
                  updateParam({ sort: sort ?? null, order: order ?? null });
                }}
                className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <option value="position:asc">Board Order</option>
                <option value="createdAt:desc">Newest First</option>
                <option value="createdAt:asc">Oldest First</option>
                <option value="priority:desc">Priority (High–Low)</option>
                <option value="dueDate:asc">Due Date (Soonest)</option>
                <option value="number:desc">Task ID (Descending)</option>
              </select>
            </div>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  clearAllFilters();
                  setMoreOpen(false);
                }}
                className="h-8 w-full justify-center text-xs text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                <RotateCcw className="h-3 w-3" />
                Reset all filters
              </Button>
            )}
          </div>
        )}
      </div>

      {hasActiveFilters && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={clearAllFilters}
          className="h-9 px-2.5 text-xs text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          title="Reset filters"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Reset</span>
        </Button>
      )}

      {/* Segmented Board / List Toggle */}
      <div
        className="ml-auto inline-flex h-9 items-center rounded-lg border border-stone-200 bg-white p-0.5 dark:border-stone-800/80 dark:bg-[#141210]"
        role="group"
        aria-label="View mode"
      >
        <button
          type="button"
          onClick={() => updateParam({ view: "kanban" })}
          aria-pressed={filters.view === "kanban"}
          className={cn(
            "inline-flex h-7.5 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors",
            filters.view === "kanban"
              ? "bg-stone-100 text-stone-900 dark:bg-stone-900 dark:text-[#FAFAF9]"
              : "text-stone-500 hover:text-stone-800 dark:text-[#A8A29E] dark:hover:text-[#FAFAF9]"
          )}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          Board
        </button>
        <button
          type="button"
          onClick={() => updateParam({ view: "list" })}
          aria-pressed={filters.view === "list"}
          className={cn(
            "inline-flex h-7.5 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors",
            filters.view === "list"
              ? "bg-stone-100 text-stone-900 dark:bg-stone-900 dark:text-[#FAFAF9]"
              : "text-stone-500 hover:text-stone-800 dark:text-[#A8A29E] dark:hover:text-[#FAFAF9]"
          )}
        >
          <List className="h-3.5 w-3.5" />
          List
        </button>
        <button
          type="button"
          onClick={() => updateParam({ view: "calendar" })}
          aria-pressed={filters.view === "calendar"}
          className={cn(
            "inline-flex h-7.5 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors",
            filters.view === "calendar"
              ? "bg-stone-100 text-stone-900 dark:bg-stone-900 dark:text-[#FAFAF9]"
              : "text-stone-500 hover:text-stone-800 dark:text-[#A8A29E] dark:hover:text-[#FAFAF9]"
          )}
        >
          <Calendar className="h-3.5 w-3.5" />
          Calendar
        </button>
      </div>
    </div>
  );
}
