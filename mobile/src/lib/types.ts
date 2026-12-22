// The JSON shapes the website's API returns to the app (docs/mobile-plan.md phase 2).
// They mirror src/components/feed/PostCard.tsx, src/lib/posts/detail.ts and
// src/lib/profile/bundle.ts; those import web-only files, so the app can't share them.
import type { Connection } from "@/lib/people/connection";
import type { PostKind } from "@/lib/posts/input";
import type { SaleState } from "@/lib/posts/sale";

export type PostCard = {
  id: string;
  title: string;
  priceGhs: number | null;
  category: string;
  campus: string;
  sellerName: string;
  sellerAvatarUrl?: string;
  authorId?: string;
  imageUrl?: string;
  photos?: string[];
  postedAgo: string;
  likes: number;
  liked: boolean;
  saved: boolean;
  mine?: boolean;
  saleState?: SaleState;
  body?: string;
  kind?: PostKind;
};

export type FeedPage = { cards: PostCard[]; nextOffset: number | null };

export type PostDetail = Required<Pick<PostCard, "photos" | "mine" | "authorId">> &
  Omit<PostCard, "body"> & { body: string | null; saleState: SaleState; kind: PostKind; edited: boolean };

export type Comment = { id: string; body: string; authorName: string; postedAgo: string; mine: boolean };

export type Profile = {
  id: string;
  name: string;
  username: string | null;
  avatarUrl?: string;
  campus: string;
  memberSince: string;
  bio: string | null;
  tier: 0 | 1 | 2;
  handovers: number;
};

export type SocialLink = { platform: string; url: string; visibility: string };

export type Review = {
  id: string; rating: number; body: string | null; role: "buyer" | "seller"; createdAt: string;
  reviewerId: string; reviewerName: string; reviewerUsername?: string | null; avatarUrl?: string;
};

export type ProfileBundle = {
  profile: Profile;
  mine: boolean;
  posts: PostCard[];
  links: SocialLink[];
  reviews: { summary: { count: number; average: number | null }; reviews: Review[] };
  connection: Connection | null;
  saved: PostCard[] | null;
};

export type Person = {
  id: string; username: string | null; displayName: string; campus: string | null; confirmed: boolean; avatarUrl?: string;
};
