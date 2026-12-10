import { cn } from "@/lib/utils";

interface UserAvatarProps {
  name?: string | null;
  email?: string | null;
  size?: "xs" | "sm" | "md";
  className?: string;
}

const WARM_PALETTE = [
  "bg-amber-500/20 text-amber-800 ring-amber-500/30 dark:text-amber-300",
  "bg-orange-500/20 text-orange-800 ring-orange-500/30 dark:text-orange-300",
  "bg-yellow-500/20 text-yellow-800 ring-yellow-500/30 dark:text-yellow-300",
  "bg-rose-500/20 text-rose-800 ring-rose-500/30 dark:text-rose-300",
  "bg-stone-500/20 text-stone-800 ring-stone-500/30 dark:text-stone-200",
];

const SIZE_CLASSES = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-xs",
  md: "h-9 w-9 text-sm",
};

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name || "").trim();
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  }
  const emailSource = (email || "U").trim();
  return emailSource.slice(0, 2).toUpperCase();
}

function getColorClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return WARM_PALETTE[hash % WARM_PALETTE.length] ?? WARM_PALETTE[0]!;
}

export function UserAvatar({
  name,
  email,
  size = "sm",
  className,
}: UserAvatarProps) {
  const seed = (name || email || "user").trim().toLowerCase();
  const initials = getInitials(name, email);
  const colorClass = getColorClass(seed);

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-1 ring-inset",
        SIZE_CLASSES[size],
        colorClass,
        className
      )}
    >
      {initials}
    </span>
  );
}
