import Link from "next/link";
import { Bell } from "lucide-react";
import { unreadLabel } from "@/lib/messages/input";

/** The bell on Home: opens /notifications. The badge counts unread ones (max "9+"). */
export function NotificationsLink({ count }: { count: number }) {
  const badge = unreadLabel(count);
  const label = badge ? `Notifications, ${badge} unread` : "Notifications";
  return (
    <Link href="/notifications" aria-label={label} className="relative inline-flex rounded-pill p-2 hover:bg-ink/[0.06]">
      <Bell aria-hidden strokeWidth={badge ? 2.4 : 1.8} className="h-6 w-6" />
      {badge && (
        <span aria-hidden
          className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-pill bg-accent px-1.5 font-mono text-[11px] text-paper">
          {badge}
        </span>
      )}
    </Link>
  );
}
