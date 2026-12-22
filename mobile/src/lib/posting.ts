import type { BoardKind, PostKind } from "@/lib/posts/input";
import type { SaleState } from "@/lib/posts/sale";
import { api, postJson } from "./api";
import { photoFile } from "./photo";
import { supabase } from "./supabase";
import type { FeedPage } from "./types";

// Posting from the app (docs/mobile-plan.md phase 4). The website's routes do every check:
// tier, the first-day wait, 3 a day, and the photo pipeline (magic bytes, nudity scan, EXIF strip).

export type ComposeInfo = {
  tier: number; campusId: string | null; cooldown: string | null;
  remaining: { offer: number; wanted: number; board: number };
};
export type PostValues = { title: string; price: string; category: string; campusId: string; body: string };
export type Posted = { id: string; held: boolean; remaining: number };

const id = (value: string) => encodeURIComponent(value);

export const loadComposeInfo = () => api<ComposeInfo>("/api/posts");

export function createPost(kind: PostKind, values: PostValues, photos: string[]) {
  const form = new FormData();
  form.append("kind", kind);
  Object.entries(values).forEach(([k, v]) => form.append(k, v));
  photos.forEach((uri) => form.append("images", photoFile(uri)));
  return api<Posted>("/api/posts", { method: "POST", body: form });
}

export const editPost = (postId: string, values: PostValues) => postJson(`/api/posts/${id(postId)}`, values, "PATCH");
export const setSaleState = (postId: string, state: SaleState) => postJson(`/api/posts/${id(postId)}/sale`, { state }, "PUT");

/** Your own post's editable text. RLS and the author filter mean only you get it back. */
export async function loadOwnPost(postId: string): Promise<(PostValues & { kind: PostKind }) | null> {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id;
  if (!userId) return null;
  const { data } = await supabase.from("posts").select("title, body, price_ghs, category, campus_id, kind")
    .eq("id", postId).eq("author_id", userId)
    .maybeSingle<{ title: string; body: string | null; price_ghs: number | string | null; category: string; campus_id: string | null; kind: PostKind }>();
  if (!data) return null;
  return {
    title: data.title, body: data.body ?? "", category: data.category, campusId: data.campus_id ?? "", kind: data.kind,
    price: data.price_ghs === null ? "" : String(Number(data.price_ghs)),
  };
}

export const loadWanted = (mine: boolean) => api<FeedPage>(`/api/wanted${mine ? "?campus=mine" : ""}`);

export function loadBoard(kind: BoardKind | null, mine: boolean) {
  const params = new URLSearchParams();
  if (kind) params.set("kind", kind);
  if (mine) params.set("campus", "mine");
  const query = params.toString();
  return api<FeedPage>(`/api/board${query ? `?${query}` : ""}`);
}
