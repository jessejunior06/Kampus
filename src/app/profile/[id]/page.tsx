import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { TabBarDock } from "@/components/layout/TabBar";
import { PostGrid } from "@/components/profile/PostGrid";
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import { SocialLinks } from "@/components/profile/SocialLinks";
import { SafetyMenu } from "@/components/safety/SafetyMenu";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { requireActiveAccount } from "@/lib/auth/account";
import { loadChatsBadge } from "@/lib/messages/load";
import { isUuid } from "@/lib/posts/input";
import { isBlockedBetween, loadAuthorPosts, loadProfile, loadSocialLinks } from "@/lib/profile/load";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Profile · Kampus" };
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

/** §9 /profile/[id] — another student's profile. */
export default async function OtherProfilePage({ params }: Props) {
  const { user } = await requireActiveAccount();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  if (id === user.id) redirect("/profile");
  // SECURITY: a block either way hides the whole profile, like posts and messages (§14)
  if (await isBlockedBetween(user.id, id)) notFound();

  // SECURITY: user client only — RLS decides which posts and links this viewer sees (§6 socials_read)
  const supabase = await createUserClient();
  const [profile, posts, links, chatsBadge] = await Promise.all([
    loadProfile(supabase, id),
    loadAuthorPosts(supabase, user.id, id),
    loadSocialLinks(supabase, id),
    loadChatsBadge(supabase, user.id),
  ]);
  if (!profile) notFound();

  // Requests are always about a post (migration 8), so Message opens their newest one.
  const latest = posts[0];
  const menu = (
    <SafetyMenu report={{ targetType: "user", targetId: profile.id }}
      block={{ userId: profile.id, name: profile.name, after: "/" }} />
  );

  return (
    <div className="min-h-dvh pb-28">
      <main className="mx-auto max-w-md space-y-8 px-4 pt-4 md:max-w-3xl">
        <Link href="/" aria-label="Back to the feed" className="-ml-2 inline-flex rounded-pill p-2 hover:bg-ink/[0.06]">
          <ArrowLeft aria-hidden strokeWidth={1.8} className="h-6 w-6" />
        </Link>
        <div className="space-y-4">
          <ProfileHeader profile={profile} actions={menu} />
          {latest && (
            <Link href={`/chats/new?post=${latest.id}`}
              className="flex h-12 w-full items-center justify-center rounded-pill bg-ink px-6 text-paper hover:bg-ink/90 sm:inline-flex sm:w-auto">
              Message {profile.name}
            </Link>
          )}
        </div>

        {links.length > 0 && (
          <section className="space-y-4">
            <SectionHeader title="Elsewhere" sub="links they chose to share with you" />
            <SocialLinks links={links} />
          </section>
        )}

        <section className="space-y-4">
          <SectionHeader title="For sale" sub={posts.length === 1 ? "1 post" : `${posts.length} posts`} />
          <PostGrid posts={posts} label={`${profile.name}'s posts`} empty={`${profile.name} has nothing for sale right now.`} />
        </section>
      </main>
      <TabBarDock active="profile" chatsBadge={chatsBadge} />
    </div>
  );
}
