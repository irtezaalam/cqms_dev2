import { redirect } from "next/navigation";
import { auth } from "@/auth/auth";
import { getUnreadNotifications, getUnreadNotificationCount } from "@/lib/queries";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { MobileTopBar } from "@/components/layout/mobile-top-bar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const userName = session.user.name ?? session.user.email ?? "User";

  // Fetch notification data server-side so the bell renders with the correct
  // count and list on first load — no client-side fetch needed for SSR.
  const [notificationCount, notifications] = await Promise.all([
    getUnreadNotificationCount(session.user.id),
    getUnreadNotifications(session.user.id),
  ]);

  return (
    <div className="flex min-h-screen">
      <Sidebar
        role={session.user.role}
        userName={userName}
        notificationCount={notificationCount}
        notifications={notifications}
      />
      <div className="flex-1 pb-20 md:pb-0">
        <MobileTopBar
          userName={userName}
          notificationCount={notificationCount}
          notifications={notifications}
        />
        <main className="mx-auto max-w-6xl px-4 py-6 md:px-8">{children}</main>
      </div>
      <MobileNav role={session.user.role} />
    </div>
  );
}
