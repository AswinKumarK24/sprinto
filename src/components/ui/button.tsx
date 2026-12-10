import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 dark:focus-visible:ring-offset-[#0C0A09] cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-amber-600 text-white hover:bg-amber-700 dark:bg-amber-600 dark:text-[#FAFAF9] dark:hover:bg-amber-700",
        destructive:
          "bg-red-700 text-white hover:bg-red-800 dark:bg-red-800 dark:hover:bg-red-700",
        outline:
          "border border-stone-200 bg-white hover:bg-stone-100 text-stone-900 dark:border-stone-800/80 dark:bg-[#141210] dark:text-[#FAFAF9] dark:hover:bg-stone-900",
        secondary:
          "bg-stone-100 text-stone-900 hover:bg-stone-200 dark:bg-stone-900 dark:text-[#FAFAF9] dark:hover:bg-stone-800",
        ghost:
          "hover:bg-stone-100 text-stone-700 dark:text-[#A8A29E] dark:hover:bg-stone-900/70 dark:hover:text-[#FAFAF9]",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-6",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
