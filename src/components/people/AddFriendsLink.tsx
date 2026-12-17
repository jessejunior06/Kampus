import Link from "next/link";
import { UserPlus } from "lucide-react";
import { unreadLabel } from "@/lib/messages/input";

/**
 * Top-right of Chats: opens Add friends. The badge counts people who added you and you
 * haven't added back. Only you see it: it's a to-do count, not a public follower count.
 */
export function AddFriendsLink({ count }: { count: number }) {
  const badge = unreadLabel(count);
  const label = badge ? `Add friends, ${count === 1 ? "1 person" : `${badge} people`} added you` : "Add friends";
  return (
    <Link href="/add" aria-label={label} className="relative inline-flex rounded-pill p-2 hover:bg-ink/[0.06]">
      <UserPlus aria-hidden strokeWidth={badge ? 2.4 : 1.8} className="h-6 w-6" />
      {badge && (
        <span aria-hidden
          className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-pill bg-accent px-1.5 font-mono text-[11px] text-paper">
          {badge}
        </span>
      )}
    </Link>
  );
}
