import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { TabBarDock } from "@/components/layout/TabBar";
import { AvatarEditor } from "@/components/profile/AvatarEditor";
import { BioEditor } from "@/components/profile/BioEditor";
import { PostGrid } from "@/components/profile/PostGrid";
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import { SocialLinksEditor, type SocialRowValue } from "@/components/profile/SocialLinksEditor";
import { ProfileReviews } from "@/components/reviews/ProfileReviews";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { requireActiveAccount } from "@/lib/auth/account";
import { loadChatsBadge } from "@/lib/messages/load";
import { loadAuthorPosts, loadProfile, loadSavedPosts, loadSocialLinks } from "@/lib/profile/load";
import type { Platform } from "@/lib/profile/socials";
import { ratingLabel } from "@/lib/reviews/input";
import { loadProfileReviews } from "@/lib/reviews/load";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Profile · SlydThru" };
export const dynamic = "force-dynamic";

/** §9 /profile — your own profile: posts, saved, social links, log out. */
/** Newest reviews shown on a profile (migration 28). */
const REVIEWS_SHOWN = 10;

export default async function ProfilePage() {
  const { user } = await requireActiveAccount();
  // SECURITY: user client only — RLS limits saves and links to this user's own rows (§6)
  const supabase = await createUserClient();
  const [profile, posts, saved, links, chatsBadge, reviews] = await Promise.all([
    loadProfile(supabase, user.id),
    loadAuthorPosts(supabase, user.id, user.id),
    loadSavedPosts(supabase, user.id),
    loadSocialLinks(supabase, user.id),
    loadChatsBadge(supabase, user.id),
    loadProfileReviews(supabase, user.id, REVIEWS_SHOWN),
  ]);
  if (!profile) notFound();

  const initialLinks: Partial<Record<Platform, SocialRowValue>> = Object.fromEntries(
    links.map((l) => [l.platform, { url: l.url, visibility: l.visibility }]),
  );
  const noPosts = profile.tier === 0
    ? <>To start selling, <Link href="/verify" className="text-indigo underline">verify with your student ID →</Link></>
    : <>Nothing for sale yet. <Link href="/create" className="text-indigo underline">Post something →</Link></>;

  return (
    <div className="min-h-dvh pb-28">
      <main className="mx-auto max-w-md space-y-8 px-4 pt-6 md:max-w-3xl">
        <div className="space-y-4">
          {/* The bio is shown and edited by BioEditor here, not by the header. */}
          <ProfileHeader profile={{ ...profile, bio: null }} rating={ratingLabel(reviews.summary.count, reviews.summary.average)} />
          <AvatarEditor avatarUrl={profile.avatarUrl} />
          <BioEditor initial={profile.bio} />
        </div>

        <section className="space-y-4">
          <SectionHeader title="Your posts" sub={posts.length === 1 ? "1 for sale" : `${posts.length} for sale`} />
          <PostGrid posts={posts} label="Your posts" empty={noPosts} />
        </section>

        <ProfileReviews reviews={reviews.reviews} viewerId={user.id} />

        <section id="saved" className="scroll-mt-6 space-y-4">
          <SectionHeader title="Saved" sub="posts you bookmarked" />
          <PostGrid posts={saved} label="Saved posts" empty="Nothing saved. Tap the bookmark on a post to keep it here." />
        </section>

        <section className="space-y-2">
          <SectionHeader title="Social links" sub="you choose who sees each one" />
          <p className="pt-2 text-sm text-ink-soft">
            After request means only people whose message request was accepted, by you or by them.
          </p>
          <SocialLinksEditor initial={initialLinks} />
        </section>

        <section className="flex items-start justify-between gap-4 border-t border-ink/10 pt-6">
          <LogoutButton />
          <span className="flex">
          <Link href="/profile/alerts"
            className="inline-flex h-10 items-center rounded-pill px-4 text-[15px] font-medium hover:bg-ink/[0.06]">
            Alerts
          </Link>
          <Link href="/profile/settings"
            className="inline-flex h-10 items-center rounded-pill px-4 text-[15px] font-medium hover:bg-ink/[0.06]">
            Settings
          </Link>
          </span>
        </section>
      </main>
      <TabBarDock active="profile" chatsBadge={chatsBadge} />
    </div>
  );
}
