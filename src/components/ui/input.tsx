import { type InputHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "h-11 w-full rounded-md border border-charcoal-900/15 bg-white px-3 text-base outline-none transition-colors focus:border-site-orange focus:ring-1 focus:ring-site-orange dark:bg-charcoal-900 dark:border-white/15 dark:text-concrete-100",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";
