import Link from "next/link";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * href is optional so existing callers (QC/PIC dashboards) keep working
 * unchanged. When provided, the whole card becomes a link to the filtered
 * view it summarizes — a stat with nowhere to click is a dead end for
 * someone trying to go from "what's wrong" to "let me look at it."
 */
export function StatCard({
  label,
  value,
  tone = "neutral",
  href,
}: {
  label: string;
  value: string | number;
  tone?: "neutral" | "orange" | "red" | "green";
  href?: string;
}) {
  const toneClass = {
    neutral: "text-charcoal-900 dark:text-concrete-100",
    orange: "text-site-orange-dark dark:text-site-orange",
    red: "text-site-red",
    green: "text-site-green",
  }[tone];

  const content = (
    <Card className={cn("p-4", href && "transition-shadow hover:shadow-sm")}>
      <p className="text-xs font-medium uppercase tracking-wide text-charcoal-500 dark:text-concrete-200/60">
        {label}
      </p>
      <p className={cn("mt-1 font-display text-3xl font-bold", toneClass)}>{value}</p>
    </Card>
  );

  return href ? <Link href={href}>{content}</Link> : content;
}
