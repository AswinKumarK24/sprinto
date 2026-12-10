import * as React from "react";
import { cn } from "@/lib/utils";

type LogoSize = "sm" | "md" | "lg";

interface SprintoLogoProps {
  className?: string;
  size?: LogoSize;
  iconOnly?: boolean;
}

const SIZE_CLASSES: Record<LogoSize, string> = {
  sm: "h-7 w-7",
  md: "h-8 w-8",
  lg: "h-10 w-10",
};

const TEXT_SIZE_CLASSES: Record<LogoSize, string> = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-lg",
};

export function SprintoLogo({
  className,
  size = "md",
  iconOnly = true,
}: SprintoLogoProps) {
  const gradientId = React.useId();

  const mark = (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(
        "shrink-0 rounded-xl shadow-[0_4px_14px_-2px_rgba(245,158,11,0.35)]",
        SIZE_CLASSES[size],
        className
      )}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="0"
          y1="0"
          x2="32"
          y2="32"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#F59E0B" />
          <stop offset="1" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${gradientId})`} />
      {/* 1px inner top-edge specular highlight */}
      <rect
        x="0.5"
        y="0.5"
        width="31"
        height="31"
        rx="8.5"
        stroke="rgba(255,255,255,0.28)"
      />
      {/* Top forward-slanted momentum bar */}
      <path d="M11.5 10.5H22.5L19.5 15H8.5L11.5 10.5Z" fill="white" />
      {/* Bottom offset momentum bar forming a geometric 'S' */}
      <path
        d="M12.5 17H23.5L20.5 21.5H9.5L12.5 17Z"
        fill="white"
        fillOpacity="0.86"
      />
    </svg>
  );

  if (iconOnly) {
    return mark;
  }

  return (
    <span className="inline-flex items-center gap-2">
      {mark}
      <span
        className={cn(
          "font-semibold tracking-tight text-stone-900 dark:text-[#FAFAF9]",
          TEXT_SIZE_CLASSES[size]
        )}
      >
        Sprinto
      </span>
    </span>
  );
}
