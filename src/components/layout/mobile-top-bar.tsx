import Link from "next/link";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { NotificationBell, type NotificationItem } from "@/components/layout/notification-bell";
import { Logo } from "@/components/layout/logo";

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
    <div className="flex items-center justify-between border-b border-charcoal-900/10 bg-white px-4 py-2.5 md:hidden dark:bg-charcoal-900 dark:border-white/10">
      <Link href="/" className="flex items-center gap-2.5 focus:outline-none">
		  <Logo className="h-12 w-auto"/>
		  <span className="h-3.5 w-[1px] bg-charcoal-900/20 dark:bg-white/20" />
		  <span className="rounded bg-charcoal-900/5 px-1.5 py-0.5 text-[14px] font-bold tracking-wider text-charcoal-700 dark:bg-white/10 dark:text-concrete-200"> CQMS </span>
      </Link>
	  <div className="flex items-center gap-1">
        <NotificationBell initialCount={notificationCount} initialNotifications={notifications} />
        <ThemeToggle />
        <SignOutButton />
      </div>
    </div>
  );
}
