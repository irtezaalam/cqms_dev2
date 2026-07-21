import { ThemeToggle } from "@/components/layout/theme-toggle";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { NotificationBell, type NotificationItem } from "@/components/layout/notification-bell";

export function MobileTopBar({
  userName,
  notificationCount,
  notifications,
}: {
  userName: string;
  notificationCount: number;
  notifications: NotificationItem[];
}) {
  return (
    <div className="flex items-center justify-between border-b border-charcoal-900/10 bg-white px-4 py-2 md:hidden dark:bg-charcoal-900 dark:border-white/10">
      <span className="text-xs font-medium text-charcoal-600 dark:text-concrete-200/70">{userName}</span>
      <div className="flex items-center gap-1">
        <NotificationBell initialCount={notificationCount} initialNotifications={notifications} />
        <ThemeToggle />
        <SignOutButton />
      </div>
    </div>
  );
}
