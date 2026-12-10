import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", ...props }, ref) => {
    return (
      <input
        type={type}
        ref={ref}
        className={cn(
          "flex h-9 w-full rounded-md border border-stone-200 bg-white px-3 py-1 text-sm shadow-xs transition-colors placeholder:text-stone-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-stone-800/80 dark:bg-[#141210] dark:text-[#FAFAF9] dark:placeholder:text-stone-500",
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";
