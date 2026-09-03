import { cn } from "@/lib/utils";

/**
 * The app's signature visual element: every Inspection/Issue number is
 * rendered as a stenciled "ID plate" — monospace, letter-spaced, bracketed
 * — everywhere it appears (issue cards, headers, timeline entries). This
 * mirrors how the numbers function in real life: a stenciled tag bolted to
 * a physical location on site.
 */
export function IdPlate({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "id-plate border-charcoal-900/20 bg-charcoal-900/[0.03] text-charcoal-800 dark:border-white/20 dark:bg-white/5 dark:text-concrete-100",
        className
      )}
    >
      <span className="opacity-40 mr-0.5">[</span>
      {children}
      <span className="opacity-40 ml-0.5">]</span>
    </span>
  );
}
