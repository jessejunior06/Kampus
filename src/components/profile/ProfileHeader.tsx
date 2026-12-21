import type { ReactNode } from "react";
import { Avatar } from "@/components/feed/PostCard";
import { TierBadge } from "@/components/trust/TierBadge";
import type { ProfileView } from "@/lib/profile/load";

type Props = {
  profile: ProfileView;
  /** Buttons or a ⋯ menu on the right. */ actions?: ReactNode;
  /** "4.8 · 12 reviews" (migration 28), or null with no reviews. */ rating?: string | null;
};

/** §9 profile top: avatar, name, @username, campus · member since, tier badge, bio. */
export function ProfileHeader({ profile, actions, rating = null }: Props) {
  return (
    <header className="space-y-3">
      <div className="flex items-start gap-4">
        <Avatar name={profile.name} src={profile.avatarUrl} size="lg" />
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="break-words font-display text-[28px] font-extrabold leading-tight tracking-tight">
            {profile.name}
          </h1>
          {profile.username && <p className="break-all text-[15px] text-ink-soft">@{profile.username}</p>}
          <p className="text-sm text-ink-soft">
            {profile.campus} · member since {profile.memberSince}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <TierBadge tier={profile.tier} handovers={profile.handovers} />
            {rating && <a href="#reviews" className="font-mono text-sm text-ink hover:underline"><span aria-hidden>★ </span>{rating}</a>}
          </div>
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      {profile.bio && <p className="whitespace-pre-line break-words text-ink">{profile.bio}</p>}
    </header>
  );
}
