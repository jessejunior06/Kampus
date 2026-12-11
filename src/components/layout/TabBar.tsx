import Link from "next/link";
import { Home, MessageCircle, Plus, Search, User, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export type Tab = "home" | "explore" | "chats" | "profile";

const TABS: Array<{ id: Tab; href: string; label: string; Icon: LucideIcon }> = [
  { id: "home", href: "/", label: "Home", Icon: Home },
  { id: "explore", href: "/explore", label: "Explore", Icon: Search },
  { id: "chats", href: "/chats", label: "Chats", Icon: MessageCircle },
  { id: "profile", href: "/profile", label: "Profile", Icon: User },
];

type TabLinkProps = { tab: (typeof TABS)[number]; active: boolean; badge?: string | null };

function TabLink({ tab, active, badge }: TabLinkProps) {
  const { href, label, Icon } = tab;
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn("flex flex-1 flex-col items-center gap-1 py-2.5 text-xs",
        active ? "font-semibold text-ink" : "text-ink-soft hover:text-ink")}
    >
      <span className="relative">
        <Icon aria-hidden strokeWidth={active ? 2.4 : 1.8} className="h-5 w-5" />
        {/* Notification dot: an allowed accent moment (§8). */}
        {badge && (
          <span aria-hidden
            className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-pill bg-accent px-1 font-mono text-[10px] font-normal leading-none text-paper">
            {badge}
          </span>
        )}
      </span>
      {label}
      {badge && <span className="sr-only">, {badge} waiting</span>}
    </Link>
  );
}

type TabBarProps = {
  active: Tab;
  /** Chats with unread messages plus unanswered requests, e.g. "3" or "9+". */
  chatsBadge?: string | null;
};

/** Bottom tab bar with the raised Sell FAB — the one place a shadow is allowed (§8). */
export function TabBar({ active, chatsBadge }: TabBarProps) {
  return (
    <nav aria-label="Main" className="relative flex items-end rounded border border-ink/10 bg-paper px-2">
      <TabLink tab={TABS[0]} active={active === "home"} />
      <TabLink tab={TABS[1]} active={active === "explore"} />
      <div className="relative flex flex-1 justify-center">
        <Link
          href="/create"
          aria-label="Sell"
          className="absolute -top-5 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-paper shadow-[0_8px_20px_-6px_rgb(232_93_63_/_0.5)]"
        >
          <Plus aria-hidden strokeWidth={2.4} className="h-6 w-6" />
        </Link>
        <span className="pb-2.5 pt-9 text-xs text-ink-soft">Sell</span>
      </div>
      <TabLink tab={TABS[2]} active={active === "chats"} badge={chatsBadge} />
      <TabLink tab={TABS[3]} active={active === "profile"} />
    </nav>
  );
}

/** The tab bar pinned to the bottom of the screen: a card floating just above the edge
 * (clear of the iPhone home indicator), phone-width and centred on bigger screens. */
export function TabBarDock({ active, chatsBadge }: TabBarProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="pointer-events-auto mx-auto max-w-md">
        <TabBar active={active} chatsBadge={chatsBadge} />
      </div>
    </div>
  );
}
