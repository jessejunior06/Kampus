import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAccount } from "@/lib/auth/account";
import { allow } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/security/origin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";
import {
  PUBLIC_BUCKET, REVIEW_BUCKET, postsToday, prepareImages, removeImages, uploadImages,
} from "@/lib/posts/create";
import { POSTS_PER_DAY, checkImageCount, parsePostFields, type PostFields } from "@/lib/posts/input";

const LIMIT_ERROR = `You've posted ${POSTS_PER_DAY} times in the last 24 hours. Try again tomorrow.`;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

type NewPost = { id: string; authorId: string; fields: PostFields; bucket: string; paths: string[] };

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

/** §9 /create: Tier 1 only, 1–4 photos through the §10 media pipeline, 3 a day. */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return fail("Forbidden.", 403);
  // SECURITY: auth required — resolve the user before anything else (§10)
  const { user, profile } = await getAccount();
  if (!user) return fail("Sign in first.", 401);
  if (profile?.status !== "active") return fail("Your account can't post right now.", 403);
  if (profile.tier < 1) return fail("Verify with your student ID to start selling.", 403);

  const admin = createAdminClient();
  if ((await postsToday(admin, user.id)) >= POSTS_PER_DAY) return fail(LIMIT_ERROR, 429);

  const form = await req.formData().catch(() => null);
  if (!form) return fail("Invalid request.", 400);
  const text = (k: string) => (typeof form.get(k) === "string" ? (form.get(k) as string) : undefined);
  const parsed = parsePostFields({
    title: text("title"), body: text("body"), price: text("price"), category: text("category"), campusId: text("campusId"),
  });
  if (!parsed.ok) return fail(parsed.error, 400);
  const files = form.getAll("images").filter((f): f is File => f instanceof File);
  const countError = checkImageCount(files.length);
  if (countError) return fail(countError, 400);

  // SECURITY: rate limit posts per user (§10), also enforced by the DB trigger.
  if (!(await allow("post", [`user:${user.id}`]))) return fail(LIMIT_ERROR, 429);

  const prepared = await prepareImages(files);
  if (!prepared.ok) return fail(prepared.error, 400);

  const id = randomUUID();
  const bucket = prepared.held ? REVIEW_BUCKET : PUBLIC_BUCKET;
  const paths = await uploadImages(admin, bucket, `${user.id}/${id}`, prepared.images);
  if (!paths) return fail("Couldn't upload your photos. Check your connection and try again.", 500);

  const insertError = await insertPost({ id, authorId: user.id, fields: parsed.data, bucket, paths }, prepared.held, admin);
  if (insertError) {
    await removeImages(admin, bucket, paths);
    if (insertError.includes("post limit reached")) return fail(LIMIT_ERROR, 429);
    console.error("post insert failed", { userId: user.id, error: insertError });
    return fail("Couldn't post that. Try again.", 500);
  }

  const remaining = Math.max(0, POSTS_PER_DAY - (await postsToday(admin, user.id)));
  return NextResponse.json({ id, held: prepared.held, remaining });
}
