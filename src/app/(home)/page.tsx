import Link from "next/link";
import { Heart } from "lucide-react";
import { HomeFeed } from "@/components/feed/HomeFeed";
import { NotificationsLink } from "@/components/notifications/NotificationsLink";
import { WantedStrip } from "@/components/wanted/WantedStrip";
import { TabBarDock } from "@/components/layout/TabBar";
import { SearchBar } from "@/components/ui/SearchBar";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { requireActiveAccount } from "@/lib/auth/account";
import { hasOpenHandover, loadFeed } from "@/lib/feed/load";
import { loadChatsBadge } from "@/lib/messages/load";
import { loadUnreadNotifications } from "@/lib/notifications/load";
import { createUserClient } from "@/lib/supabase/server";
import { WANTED_PREVIEW } from "@/lib/wanted/budget";
import { loadWanted } from "@/lib/wanted/load";

// The feed is per viewer (blocks, likes, saves): never cache it.
export const dynamic = "force-dynamic";

/** §9 `/` — home feed. */
export default async function Home() {
  const { user } = await requireActiveAccount();
  // SECURITY: user client only — RLS decides which posts this viewer may see (§6)
  const supabase = await createUserClient();
  const [initial, atHandover, chatsBadge, unreadNotifications, requests] = await Promise.all([
    loadFeed(supabase, user.id, { mode: "fresh", offset: 0 }),
    hasOpenHandover(supabase, user.id),
    loadChatsBadge(supabase, user.id),
    loadUnreadNotifications(supabase),
    loadWanted(supabase, user.id, null, WANTED_PREVIEW),
  ]);

  return (
    <div className="min-h-dvh pb-24">
      <main className="mx-auto max-w-md px-4 pt-6">
        <header className="mb-5 flex items-center justify-between">
          <h1 className="font-display text-[32px] font-extrabold tracking-tight">
            Kampus<span className="text-accent"> .</span>
          </h1>
          <div className="flex items-center">
            <NotificationsLink count={unreadNotifications} />
            <Link href="/profile#saved" aria-label="Saved posts" className="rounded-pill p-2 hover:bg-ink/[0.06]">
              <Heart aria-hidden strokeWidth={1.8} className="h-6 w-6" />
            </Link>
          </div>
        </header>
        <HomeFeed initial={initial}>
          <SearchBar />
          {atHandover && (
            <p className="text-sm text-ink-soft">
              ★ At a handover?{" "}
              <Link href="/handover/scan" className="text-indigo underline">Scan the buyer&apos;s code to confirm.</Link>
            </p>
          )}
          <WantedStrip requests={requests} />
          <SectionHeader title="New on campus" sub="posted in the last 3 days" />
        </HomeFeed>
      </main>
      <TabBarDock active="home" chatsBadge={chatsBadge} />
    </div>
  );
}
