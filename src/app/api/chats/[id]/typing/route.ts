import { NextResponse } from "next/server";
import { isMember } from "@/lib/messages/load";
import { markTyping } from "@/lib/messages/typing";
import { fail, guardActiveUser, type IdContext } from "@/lib/posts/engagement-route";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";

/** "I'm typing" for a few seconds (chat basics, 2026-12-21). Stored only in Redis. */
export async function POST(req: Request, ctx: IdContext) {
  const guard = await guardActiveUser(req, ctx);
  if (!guard.ok) return guard.res;
  // Over the limit: quietly skip. Typing is a nicety, never an error the person sees.
  if (!(await allow("typing", [guard.userId]))) return new NextResponse(null, { status: 204 });
  // SECURITY: ownership — only members of this chat can say they're typing in it
  if (!(await isMember(await createUserClient(), guard.userId, guard.id))) return fail("Not found.", 404);
  await markTyping(guard.id, guard.userId).catch(() => undefined);
  return new NextResponse(null, { status: 204 });
}
