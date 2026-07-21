"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, AlertTriangle, FolderKanban, Camera } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/issues", label: "Issues", icon: AlertTriangle },
];

/**
 * "Mobile-first rule (VERY IMPORTANT) ... UI must prioritize speed over
 * density." A bottom tab bar keeps primary navigation reachable with a
 * thumb on a phone held one-handed on site, with a center camera-capture
 * shortcut since "Camera capture is the default for evidence."
 */
export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 flex border-t border-charcoal-900/10 bg-white md:hidden dark:bg-charcoal-900 dark:border-white/10">
      {TABS.slice(0, 2).map((tab) => (
        <NavTab key={tab.href} {...tab} active={pathname.startsWith(tab.href)} />
      ))}

      <Link
        href="/capture"
        aria-label="Capture evidence"
        className="relative -mt-5 flex flex-1 flex-col items-center justify-end pb-2"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-site-orange text-white shadow-lg">
          <Camera className="h-5 w-5" />
        </span>
      </Link>

      {TABS.slice(2).map((tab) => (
        <NavTab key={tab.href} {...tab} active={pathname.startsWith(tab.href)} />
      ))}
    </nav>
  );
}

function NavTab({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs",
        active ? "text-site-orange" : "text-charcoal-500 dark:text-concrete-200/60"
      )}
    >
      <Icon className="h-5 w-5" />
      {label}
    </Link>
  );
}
