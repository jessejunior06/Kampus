import { after, NextResponse } from "next/server";
import { pushComment } from "@/lib/push/bell-notify";
import { COMMENT_GENERIC_ERROR, commentErrorMessage, parseComment, toCommentView } from "@/lib/posts/engagement";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";

const LIMIT_ERROR = "You've commented 30 times in the last hour. Try again later.";

/** Adds a comment to a post the user can see. Rules: migration 7 (length, 30/hour, new-account links). */
export async function POST(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;

  const payload = await req.json().catch(() => null);
  const parsed = parseComment(payload?.body);
  if (!parsed.ok) return fail(parsed.error, 400);
  if (!(await allow("comment", [guard.userId]))) return fail(LIMIT_ERROR, 429);

  const supabase = await createUserClient();
  // SECURITY: ownership — author_id comes from the session, never the client (§10)
  const { data, error } = await supabase
    .from("comments")
    .insert({ post_id: guard.id, author_id: guard.userId, body: parsed.body })
    .select("id, body, created_at, author_id")
    .single();
  if (error || !data) {
    const message = commentErrorMessage(error?.message ?? "");
    const unexpected = message === COMMENT_GENERIC_ERROR;
    // SECURITY: never log comment bodies (§10) — the error code is enough.
    if (unexpected) console.error("comment insert failed", { code: error?.code });
    return fail(message, unexpected ? 500 : 400);
  }
  after(() => pushComment(guard.id, data.id));
  const comment = toCommentView({ ...data, author: { display_name: guard.displayName } }, guard.userId, new Date());
  return NextResponse.json({ comment }, { status: 201 });
}
