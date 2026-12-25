import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { TabBarDock } from "@/components/layout/TabBar";
import { ConnectButtons } from "@/components/people/ConnectButtons";
import { PostGrid } from "@/components/profile/PostGrid";
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import { SocialLinks } from "@/components/profile/SocialLinks";
import { SafetyMenu } from "@/components/safety/SafetyMenu";
import { ProfileReviews } from "@/components/reviews/ProfileReviews";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { requireActiveAccount } from "@/lib/auth/account";
import { loadChatsBadge } from "@/lib/messages/load";
import { loadConnection } from "@/lib/people/load";
import { isUuid } from "@/lib/posts/input";
import { isBlockedBetween, loadAuthorPosts, loadProfile, loadSocialLinks } from "@/lib/profile/load";
import { ratingLabel } from "@/lib/reviews/input";
import { loadProfileReviews } from "@/lib/reviews/load";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Profile · SlydThru" };
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

/** §9 /profile/[id] — another student's profile. */
/** Newest reviews shown on a profile (migration 28). */
const REVIEWS_SHOWN = 10;

export default async function OtherProfilePage({ params }: Props) {
  const { user } = await requireActiveAccount();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  if (id === user.id) redirect("/profile");
  // SECURITY: a block either way hides the whole profile, like posts and messages (§14)
  if (await isBlockedBetween(user.id, id)) notFound();

  // SECURITY: user client only — RLS decides which posts and links this viewer sees (§6 socials_read)
  const supabase = await createUserClient();
  const [profile, posts, links, chatsBadge, connection, reviews] = await Promise.all([
    loadProfile(supabase, id),
    loadAuthorPosts(supabase, user.id, id),
    loadSocialLinks(supabase, id),
    loadChatsBadge(supabase, user.id),
    loadConnection(supabase, id),
    loadProfileReviews(supabase, id, REVIEWS_SHOWN),
  ]);
  if (!profile) notFound();

  // Requests are always about a post (migration 8), so Message opens their newest one.
  // Friends message in their chat instead (migration 21).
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
          <ProfileHeader profile={profile} actions={menu} rating={ratingLabel(reviews.summary.count, reviews.summary.average)} />
          <ConnectButtons person={{ id: profile.id, name: profile.name }} initial={connection}
            requestHref={latest ? `/chats/new?post=${latest.id}` : null} />
        </div>

        {links.length > 0 && (
          <section className="space-y-4">
            <SectionHeader title="Elsewhere" sub="links they chose to share with you" />
            <SocialLinks links={links} />
          </section>
        )}

        <ProfileReviews reviews={reviews.reviews} viewerId={user.id} />

        <section className="space-y-4">
          <SectionHeader title="For sale" sub={posts.length === 1 ? "1 post" : `${posts.length} posts`} />
          <PostGrid posts={posts} label={`${profile.name}'s posts`} empty={`${profile.name} has nothing for sale right now.`} />
        </section>
      </main>
      <TabBarDock active="profile" chatsBadge={chatsBadge} />
    </div>
  );
}
