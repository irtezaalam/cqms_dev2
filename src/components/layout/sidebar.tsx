import Link from "next/link";
import { LayoutDashboard, AlertTriangle, FolderKanban, Users, History } from "lucide-react";
import type { Role } from "@prisma/client";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { NotificationBell, type NotificationItem } from "@/components/layout/notification-bell";

const NAV: Array<{ href: string; label: string; icon: typeof LayoutDashboard; roles?: Role[] }> = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/issues", label: "Issues", icon: AlertTriangle },
  { href: "/admin/users", label: "Users", icon: Users, roles: ["ADMIN"] },
  { href: "/admin/audit-log", label: "Audit log", icon: History, roles: ["ADMIN"] },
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
      <div className="flex items-center justify-between px-5 py-5">
        <span className="font-display text-xl font-bold tracking-wide">CQMS</span>
        <NotificationBell initialCount={notificationCount} initialNotifications={notifications} />
      </div>
      <nav className="flex-1 space-y-1 px-3">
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
          <p className="text-charcoal-500 dark:text-concrete-200/60">{role.replace("_", " ")}</p>
        </div>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <SignOutButton />
        </div>
      </div>
    </aside>
  );
}
