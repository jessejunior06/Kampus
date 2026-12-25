import type { Metadata } from "next";
import { TabBarDock } from "@/components/layout/TabBar";
import { Inbox } from "@/components/messages/Inbox";
import { AddFriendsLink } from "@/components/people/AddFriendsLink";
import { PushCard } from "@/components/push/PushCard";
import { requireActiveAccount } from "@/lib/auth/account";
import { chatsBadge } from "@/lib/messages/input";
import { loadInbox } from "@/lib/messages/load";
import { loadAddedYouCount } from "@/lib/people/load";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Chats · SlydThru" };
export const dynamic = "force-dynamic";

/** §9 /chats — Requests | Chats, with Add friends (and its badge) top right. */
export default async function ChatsPage() {
  const { user } = await requireActiveAccount();
  // SECURITY: user client only — RLS limits this to the viewer's own requests and conversations (§6)
  const supabase = await createUserClient();
  const [{ requests, chats }, addedYouCount] = await Promise.all([loadInbox(supabase, user.id), loadAddedYouCount(supabase)]);

  return (
    <div className="min-h-dvh pb-24">
      <main className="mx-auto max-w-md space-y-5 px-4 pt-6">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-[28px] font-extrabold tracking-tight">Chats</h1>
          <AddFriendsLink count={addedYouCount} />
        </div>
        <PushCard publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} />
        <Inbox requests={requests} chats={chats} />
      </main>
      <TabBarDock active="chats" chatsBadge={chatsBadge(chats.map((c) => (c.unread ? 1 : 0)), requests.length, addedYouCount)} />
    </div>
  );
}
