"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { markAllNotificationsRead } from "@/actions/notifications";
import { formatDateTime } from "@/lib/utils";

export interface NotificationItem {
  id: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: Date | string;
}

/**
 * Fix 1: The Notification model rows were being written correctly on issue
 * assignment, triage, and rejection — but there was no UI anywhere that
 * read from that table. The PIC's only way to know they had a new issue was
 * to open the app and check their dashboard. This makes the in-app system
 * actually useful by surfacing notifications in a visible, persistent bell
 * in every page's header/sidebar.
 *
 * Architecture note: the unread count is fetched server-side (in the app
 * layout, passed down as a prop) for SSR performance — the bell renders
 * correctly without any client-side fetch on first load. Marking as read
 * is a server action that revalidates the layout, refreshing the count.
 */
export function NotificationBell({
  initialCount,
  initialNotifications,
}: {
  initialCount: number;
  initialNotifications: NotificationItem[];
}) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(initialCount);
  const [, startTransition] = useTransition();

  function handleOpen() {
    setOpen((o) => !o);
    if (!open && count > 0) {
      setCount(0);
      startTransition(async () => {
        await markAllNotificationsRead();
      });
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleOpen}
        aria-label={`Notifications${count > 0 ? ` (${count} unread)` : ""}`}
        className="relative flex h-9 w-9 items-center justify-center rounded-md text-charcoal-600 hover:bg-charcoal-900/5 dark:text-concrete-200/70 dark:hover:bg-white/5"
      >
        <Bell className="h-4 w-4" />
        {count > 0 && (
          <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-site-orange text-[10px] font-bold text-white">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {open && (
        <>
          {/* Backdrop — closes the dropdown when tapping outside */}
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
            aria-hidden
          />

          <div className="absolute right-0 z-50 mt-1 w-80 rounded-md border border-charcoal-900/10 bg-white shadow-lg dark:border-white/10 dark:bg-charcoal-900">
            <div className="flex items-center justify-between border-b border-charcoal-900/10 px-4 py-3 dark:border-white/10">
              <p className="text-sm font-medium">Notifications</p>
              {initialNotifications.length > 0 && (
                <span className="text-xs text-charcoal-500 dark:text-concrete-200/60">
                  Marked all as read
                </span>
              )}
            </div>

            {initialNotifications.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-charcoal-500 dark:text-concrete-200/60">
                No new notifications
              </p>
            ) : (
              <ul className="max-h-80 overflow-y-auto">
                {initialNotifications.map((n) => (
                  <li key={n.id}>
                    {n.link ? (
                      <Link
                        href={n.link}
                        onClick={() => setOpen(false)}
                        className="block border-b border-charcoal-900/5 px-4 py-3 hover:bg-charcoal-900/[0.02] dark:border-white/5 dark:hover:bg-white/[0.03]"
                      >
                        <NotificationRow n={n} />
                      </Link>
                    ) : (
                      <div className="border-b border-charcoal-900/5 px-4 py-3 dark:border-white/5">
                        <NotificationRow n={n} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function NotificationRow({ n }: { n: NotificationItem }) {
  // Every item here is unread by construction — getUnreadNotifications()
  // only ever returns isRead: false rows — so these are always shown bold
  // rather than conditionally, which would misleadingly imply a mix of
  // read/unread items that this list never actually contains.
  return (
    <>
      <p className="text-sm font-medium">{n.message}</p>
      <p className="mt-0.5 text-xs text-charcoal-500 dark:text-concrete-200/60">
        {formatDateTime(n.createdAt)}
      </p>
    </>
  );
}
