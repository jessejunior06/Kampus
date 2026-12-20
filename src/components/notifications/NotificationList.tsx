import Link from "next/link";
import { Avatar } from "@/components/feed/PostCard";
import type { NotificationView } from "@/lib/notifications/view";

/** The /notifications list. Unread ones carry a small accent dot. */
export function NotificationList({ items }: { items: NotificationView[] }) {
  if (items.length === 0) {
    return <p className="text-ink-soft">Nothing yet. Likes, comments and adds show up here.</p>;
  }
  return (
    <ul className="divide-y divide-ink/10 rounded border border-ink/10">
      {items.map((n) => (
        <li key={n.id}>
          <Link href={n.href} className="flex items-start gap-3 px-4 py-3 hover:bg-ink/[0.03]">
            {n.actorName
              ? <Avatar name={n.actorName} src={n.avatarUrl} />
              : <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink font-display text-sm font-extrabold text-paper">K</span>}
            <span className="min-w-0 flex-1">
              <span className={`block break-words ${n.unread ? "font-medium text-ink" : "text-ink"}`}>{n.text}</span>
              <span className="font-mono text-xs text-ink-soft">{n.time}</span>
            </span>
            {n.unread && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent"><span className="sr-only">Unread</span></span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
