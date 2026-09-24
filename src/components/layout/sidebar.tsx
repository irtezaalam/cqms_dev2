import { Logo } from "@/components/layout/logo";
import {
  NotificationBell,
  type NotificationItem,
} from "@/components/layout/notification-bell";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import type { Role } from "@prisma/client";
import {
  AlertTriangle,
  FolderKanban,
  History,
  LayoutDashboard,
  Settings,
  Users,
} from "lucide-react";
import Link from "next/link";

const NAV: Array<{
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles?: Role[];
}> = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/issues", label: "Issues", icon: AlertTriangle },
  { href: "/admin/users", label: "Users", icon: Users, roles: ["ADMIN"] },
  {
    href: "/admin/location-proposals",
    label: "Location proposals",
    icon: FolderKanban,
    roles: ["ADMIN"],
  },
  {
    href: "/admin/audit-log",
    label: "Audit log",
    icon: History,
    roles: ["ADMIN"],
  },
  { href: "/settings", label: "Settings", icon: Settings },
];

/** Desktop-only sidebar (hidden below md — bottom nav takes over on mobile, see MobileNav). */
export function Sidebar({
  role,
  userName,
  notificationCount,
  notifications,
}: {
  role: Role;
  userName: string;
  notificationCount: number;
  notifications: NotificationItem[];
}) {
  const items = NAV.filter((item) => !item.roles || item.roles.includes(role));

  return (
    <aside className="hidden md:flex md:w-60 md:flex-col md:border-r md:border-charcoal-900/10 md:bg-white dark:md:bg-charcoal-900 dark:md:border-white/10">
      {/* Refactored Header Container */}
      <div className="flex items-center justify-between border-b border-charcoal-900/10 px-5 py-4 dark:border-white/10">
        <div className="flex items-center gap-2.5">
          <Logo />

          {/* Subtle vertical separator */}
          <span className="h-6 w-[1px] bg-charcoal-900/20 dark:bg-white/20" />

          {/* Styled app badge */}
          <span className="rounded bg-charcoal-900/5 px-1.5 py-0.5 text-xs font-bold tracking-wider text-charcoal-700 dark:bg-white/10 dark:text-concrete-200">
            CQMS
          </span>
        </div>

        <NotificationBell
          initialCount={notificationCount}
          initialNotifications={notifications}
        />
      </div>

      <nav className="flex-1 space-y-1 px-3 pt-3">
        {items.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-charcoal-700 hover:bg-charcoal-900/5 dark:text-concrete-200 dark:hover:bg-white/5"
          >
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        ))}
      </nav>

      <div className="flex items-center justify-between border-t border-charcoal-900/10 px-4 py-3 dark:border-white/10">
        <div className="text-xs">
          <p className="font-medium">{userName}</p>
          <p className="text-charcoal-500 dark:text-concrete-200/60">
            {role.replace("_", " ")}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <SignOutButton />
        </div>
      </div>
    </aside>
  );
}
