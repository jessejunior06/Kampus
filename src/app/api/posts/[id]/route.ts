import { after, NextResponse } from "next/server";
import { pushPriceDrop } from "@/lib/push/bell-notify";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { loadPostDetail } from "@/lib/posts/detail";
import { parsePostFields } from "@/lib/posts/input";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "Couldn't save that. Check your connection and try again.";
const LIMIT_ERROR = "You've edited a lot today. Try again tomorrow.";
const NOT_YOURS = "You can only edit your own posts.";

type Body = Record<string, unknown>;
const text = (body: Body, key: string) => (typeof body[key] === "string" ? (body[key] as string) : undefined);

/** One post with its comments, for the mobile app (docs/mobile-plan.md phase 2). */
export async function GET(req: Request, ctx: IdContext) {
  // SECURITY: auth required — resolve the user before anything else (§10)
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;
  try {
    // SECURITY: user client only — RLS decides whether this viewer may see the post (§6)
    const detail = await loadPostDetail(await createUserClient(), guard.userId, guard.id);
    if (!detail) return fail("Not found.", 404);
    return NextResponse.json(detail, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("post load failed", { error: err instanceof Error ? err.message : "unknown" });
    return fail("Couldn't load that post. Check your connection and try again.", 500);
  }
}

/** Edits a post's text, price, category and campus (migration 24). Photos can't change here. */
export async function PATCH(req: Request, ctx: IdContext) {
  const guarded = await guardActiveUser(req, ctx);
  if (!guarded.ok) return guarded.res;

  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body || typeof body !== "object") return fail("Invalid request.", 400);
  // SECURITY: input validation — the same rules as a new post (§9 /create)
  const parsed = parsePostFields({
    title: text(body, "title"), body: text(body, "body"), price: text(body, "price"),
    category: text(body, "category"), campusId: text(body, "campusId"),
  });
  if (!parsed.ok) return fail(parsed.error, 400);
  if (!(await allow("postEdit", [guarded.userId]))) return fail(LIMIT_ERROR, 429);

  const { title, body: description, priceGhs, category, campusId } = parsed.data;
  // SECURITY: ownership — filtered on the session's user id; posts_update_own RLS and
  // guard_post_fields check again (photos and dates stay as they were)
  const { data, error } = await (await createUserClient()).from("posts")
    .update({ title, body: description, price_ghs: priceGhs, category, campus_id: campusId, updated_at: new Date().toISOString() })
    .eq("id", guarded.id).eq("author_id", guarded.userId)
    .select("id").maybeSingle();
  if (error) {
    console.error("post edit failed", { code: error.code });
    return fail(GENERIC_ERROR, 500);
  }
  if (!data) return fail(NOT_YOURS, 404);
  // Only sends when the database just wrote a price-drop line (new lowest, once a day).
  if (priceGhs !== null) after(() => pushPriceDrop(guarded.id));
  return NextResponse.json({ ok: true });
}
