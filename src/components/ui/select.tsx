import { type SelectHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "h-11 w-full rounded-md border border-charcoal-900/15 bg-white px-3 text-base outline-none transition-colors focus:border-site-orange focus:ring-1 focus:ring-site-orange dark:bg-charcoal-900 dark:border-white/15 dark:text-concrete-100",
        className
      )}
      {...props}
    />
  )
);
Select.displayName = "Select";
