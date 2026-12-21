import "server-only";
import { after, NextResponse } from "next/server";
import { pushLike } from "@/lib/push/bell-notify";
import { getAccount } from "@/lib/auth/account";
import { isUuid } from "@/lib/posts/input";
import { isSameOrigin } from "@/lib/security/origin";
import { createUserClient } from "@/lib/supabase/server";

export type IdContext = { params: Promise<{ id: string }> };
export const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

const GENERIC_ERROR = "Couldn't save that. Check your connection and try again.";
const UNIQUE_VIOLATION = "23505";

type Session = { ok: true; userId: string; displayName: string } | { ok: false; res: NextResponse };
type Guarded = (Session & { ok: true; id: string }) | { ok: false; res: NextResponse };

/** Same-origin, signed in, account active. For routes without an id in the path. */
export async function guardSession(req: Request): Promise<Session> {
  // SECURITY: CSRF — state-changing routes require a same-origin request (§10)
  if (req.method !== "GET" && !isSameOrigin(req)) return { ok: false, res: fail("Forbidden.", 403) };
  // SECURITY: auth required — resolve the user before anything else (§10)
  const { user, profile } = await getAccount();
  if (!user) return { ok: false, res: fail("Sign in first.", 401) };
  if (profile?.status !== "active") return { ok: false, res: fail("Your account can't do that right now.", 403) };
  return { ok: true, userId: user.id, displayName: profile.display_name };
}

/** Checks shared by every write on a resource id: the session checks plus a valid id. */
export async function guardActiveUser(req: Request, ctx: IdContext): Promise<Guarded> {
  const session = await guardSession(req);
  if (!session.ok) return session;
  const { id } = await ctx.params;
  if (!isUuid(id)) return { ok: false, res: fail("Not found.", 404) };
  return { ...session, id };
}

/**
 * PUT adds, DELETE removes, both idempotent. Rows are always keyed on the
 * signed-in user's id; RLS also refuses posts this user can't see (migration 7).
 */
export function toggleHandlers(table: "post_likes" | "saved_posts") {
  async function PUT(req: Request, ctx: IdContext) {
    const guard = await guardActiveUser(req, ctx);
    if (!guard.ok) return guard.res;
    const supabase = await createUserClient();
    // SECURITY: ownership — user_id comes from the session, never the client (§10)
    const { error } = await supabase.from(table).insert({ post_id: guard.id, user_id: guard.userId });
    // A like that starts a new bell line also buzzes the author's phone (2026-12-21).
    if (!error && table === "post_likes") after(() => pushLike(guard.id, guard.userId));
    if (!error || error.code === UNIQUE_VIOLATION) return NextResponse.json({ ok: true });
    if (error.message.includes("row-level security")) return fail("This post isn't available.", 404);
    console.error(`${table} insert failed`, { code: error.code });
    return fail(GENERIC_ERROR, 500);
  }

  async function DELETE(req: Request, ctx: IdContext) {
    const guard = await guardActiveUser(req, ctx);
    if (!guard.ok) return guard.res;
    const supabase = await createUserClient();
    const { error } = await supabase.from(table).delete().eq("post_id", guard.id).eq("user_id", guard.userId);
    if (!error) return NextResponse.json({ ok: true });
    console.error(`${table} delete failed`, { code: error.code });
    return fail(GENERIC_ERROR, 500);
  }

  return { PUT, DELETE };
}
