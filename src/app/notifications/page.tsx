import type { Metadata } from "next";
import { BackLink } from "@/components/layout/BackLink";
import { TabBarDock } from "@/components/layout/TabBar";
import { NotificationList } from "@/components/notifications/NotificationList";
import { requireActiveAccount } from "@/lib/auth/account";
import { loadChatsBadge } from "@/lib/messages/load";
import { loadNotifications, markNotificationsRead } from "@/lib/notifications/load";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Notifications · SlydThru" };
export const dynamic = "force-dynamic";

/** Likes, comments, adds, accepted requests, handovers and notices from SlydThru (migration 25). */
export default async function NotificationsPage() {
  const { user } = await requireActiveAccount();
  // SECURITY: user client only — each person sees only their own notifications (RLS)
  const supabase = await createUserClient();
  const [items, chatsBadge] = await Promise.all([loadNotifications(supabase), loadChatsBadge(supabase, user.id)]);
  // Loaded first so this visit still shows which ones were new.
  await markNotificationsRead(supabase);

  return (
    <div className="min-h-dvh pb-28">
      <main className="mx-auto max-w-md space-y-5 px-4 pt-4">
        <BackLink href="/" label="Back to the feed" />
        <h1 className="font-display text-[28px] font-extrabold tracking-tight">Notifications</h1>
        <NotificationList items={items} />
      </main>
      <TabBarDock active="home" chatsBadge={chatsBadge} />
    </div>
  );
}
