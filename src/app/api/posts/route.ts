import { randomUUID } from "node:crypto";
import { after, NextResponse } from "next/server";
import { pushNewPostAlerts } from "@/lib/push/bell-notify";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAccount } from "@/lib/auth/account";
import { allow } from "@/lib/rate-limit";
import { loadComposeInfo } from "@/lib/posts/compose";
import { isSameOrigin } from "@/lib/security/origin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";
import {
  PUBLIC_BUCKET, REVIEW_BUCKET, postsToday, prepareImages, removeImages, uploadImages,
} from "@/lib/posts/create";
import { POSTS_PER_DAY, checkImageCount, isBoardKind, isPostKind, parsePostFields, type PostFields, type PostKind } from "@/lib/posts/input";

const BOARD_LIMIT_ERROR = `You've posted ${POSTS_PER_DAY} times on the board in the last 24 hours. Try again tomorrow.`;
const LIMIT_ERRORS: Record<PostKind, string> = {
  offer: `You've posted ${POSTS_PER_DAY} times in the last 24 hours. Try again tomorrow.`,
  wanted: `You've asked for ${POSTS_PER_DAY} things in the last 24 hours. Try again tomorrow.`,
  lost: BOARD_LIMIT_ERROR, found: BOARD_LIMIT_ERROR, notice: BOARD_LIMIT_ERROR,
};
const WAIT_ERROR = "You can post a request once your account is a day old.";
const BOARD_WAIT_ERROR = "You can post on the board once your account is a day old.";
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The mobile app's posting screens: tier, campus, the first-day wait and posts left today. */
export async function GET() {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const { user, profile } = await getAccount();
  if (!user) return fail("Sign in first.", 401);
  if (profile?.status !== "active") return fail("Your account can't post right now.", 403);
  try {
    // SECURITY: the admin client only counts this user's own posts (same as /create)
    const info = await loadComposeInfo(await createUserClient(), createAdminClient(), user.id);
    if (!info) return fail("Sign in first.", 401);
    return NextResponse.json(info, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("compose info failed", { error: err instanceof Error ? err.message : "unknown" });
    return fail("Couldn't load that. Check your connection and try again.", 500);
  }
}

type NewPost = { id: string; authorId: string; fields: PostFields; kind: PostKind; bucket: string; paths: string[] };

/** Published posts go in through RLS as the user; held ones as hidden + a review report. */
async function insertPost(post: NewPost, held: boolean, admin: SupabaseClient): Promise<string | null> {
  const row = {
    id: post.id,
    author_id: post.authorId,
    title: post.fields.title,
    body: post.fields.body,
    price_ghs: post.fields.priceGhs,
    category: post.fields.category,
    campus_id: post.fields.campusId,
    kind: post.kind,
    media: post.paths.map((path) => ({ bucket: post.bucket, path })),
  };
  if (!held) {
    const { error } = await (await createUserClient()).from("posts").insert(row);
    return error?.message ?? null;
  }
  const { error } = await admin.from("posts").insert({ ...row, status: "hidden", hidden_at: new Date().toISOString() });
  if (error) return error.message;
  const { error: reportError } = await admin.from("reports").insert({
    reporter_id: null, target_type: "post", target_id: post.id, reason: "other",
    details: "[MEDIA REVIEW] Image scan unavailable. Photos are in pending-review.",
  });
  if (reportError) console.error("media review report failed", { postId: post.id, error: reportError.message });
  return null;
}

/** The "Looking for" wait: a new account can't post a request in its first 24 hours. */
async function inFirstDay(userId: string): Promise<boolean> {
  const { data } = await (await createUserClient()).from("profiles").select("can_send_messages_after")
    .eq("id", userId).maybeSingle<{ can_send_messages_after: string }>();
  return !data || new Date(data.can_send_messages_after) > new Date();
}

/**
 * §9 /create: items for sale (Tier 1, 1–4 photos) and "Looking for" requests (migration 27:
 * anyone past their first day, 0–2 photos). Photos go through the §10 pipeline; 3 a day of each.
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return fail("Forbidden.", 403);
  // SECURITY: auth required — resolve the user before anything else (§10)
  const { user, profile } = await getAccount();
  if (!user) return fail("Sign in first.", 401);
  if (profile?.status !== "active") return fail("Your account can't post right now.", 403);

  const form = await req.formData().catch(() => null);
  if (!form) return fail("Invalid request.", 400);
  const text = (k: string) => (typeof form.get(k) === "string" ? (form.get(k) as string) : undefined);
  const kind = text("kind") ?? "offer";
  if (!isPostKind(kind)) return fail("Invalid request.", 400);
  // SECURITY: who may post — selling needs Tier 1; requests need a day-old account (also RLS)
  if (kind === "offer" && profile.tier < 1) return fail("Verify with your student ID to start selling.", 403);
  if (kind === "wanted" && (await inFirstDay(user.id))) return fail(WAIT_ERROR, 403);
  // SECURITY: the board (migration 31) has the same day-old rule (also RLS)
  const board = isBoardKind(kind);
  if (board && (await inFirstDay(user.id))) return fail(BOARD_WAIT_ERROR, 403);

  const admin = createAdminClient();
  if ((await postsToday(admin, user.id, kind)) >= POSTS_PER_DAY) return fail(LIMIT_ERRORS[kind], 429);

  const parsed = parsePostFields({
    // Board posts have no price or category (posts_board_no_price; category is always Other).
    title: text("title"), body: text("body"), price: board ? "" : text("price"),
    category: board ? "Other" : text("category"), campusId: text("campusId"),
  });
  if (!parsed.ok) return fail(parsed.error, 400);
  const files = form.getAll("images").filter((f): f is File => f instanceof File);
  const countError = checkImageCount(files.length, kind);
  if (countError) return fail(countError, 400);

  // SECURITY: rate limit posts per user (§10), also enforced by the DB trigger.
  if (!(await allow(kind === "offer" ? "post" : board ? "board" : "wanted", [`user:${user.id}`]))) return fail(LIMIT_ERRORS[kind], 429);

  const prepared = files.length > 0 ? await prepareImages(files) : { ok: true as const, images: [], held: false };
  if (!prepared.ok) return fail(prepared.error, 400);

  const id = randomUUID();
  const bucket = prepared.held ? REVIEW_BUCKET : PUBLIC_BUCKET;
  const paths = prepared.images.length > 0 ? await uploadImages(admin, bucket, `${user.id}/${id}`, prepared.images) : [];
  if (!paths) return fail("Couldn't upload your photos. Check your connection and try again.", 500);

  const insertError = await insertPost({ id, authorId: user.id, fields: parsed.data, kind, bucket, paths }, prepared.held, admin);
  if (insertError) {
    await removeImages(admin, bucket, paths);
    if (insertError.includes("post limit reached")) return fail(LIMIT_ERRORS[kind], 429);
    console.error("post insert failed", { userId: user.id, error: insertError });
    return fail("Couldn't post that. Try again.", 500);
  }

  // Held posts aren't published yet, so they match no alerts.
  if (!prepared.held && kind === "offer") after(() => pushNewPostAlerts(id));
  const remaining = Math.max(0, POSTS_PER_DAY - (await postsToday(admin, user.id, kind)));
  return NextResponse.json({ id, held: prepared.held, remaining });
}
