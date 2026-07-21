import { type TextareaHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "min-h-24 w-full rounded-md border border-charcoal-900/15 bg-white px-3 py-2 text-base outline-none transition-colors focus:border-site-orange focus:ring-1 focus:ring-site-orange dark:bg-charcoal-900 dark:border-white/15 dark:text-concrete-100",
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = "Textarea";
