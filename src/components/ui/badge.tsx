import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "orange" | "amber" | "blue" | "green" | "red";

const TONES: Record<Tone, string> = {
  neutral: "bg-charcoal-900/5 text-charcoal-700 dark:bg-white/10 dark:text-concrete-100",
  orange: "bg-site-orange/10 text-site-orange-dark dark:text-site-orange",
  amber: "bg-site-amber/15 text-amber-700 dark:text-site-amber",
  blue: "bg-site-blue/10 text-site-blue",
  green: "bg-site-green/10 text-site-green",
  red: "bg-site-red/10 text-site-red",
};

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
}

export function Badge({ className, tone = "neutral", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-semibold uppercase tracking-wide",
        TONES[tone],
        className
      )}
      {...props}
    />
  );
}
