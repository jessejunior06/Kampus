import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin } from "@/lib/security/origin";
import { allow } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient, getRequestUser } from "@/lib/supabase/server";
import { buildAppealReport } from "@/lib/signup/guards";

const Body = z.object({ text: z.string().max(4000) });

/** §4: a suspended user appeals. Stored as a `reports` row prefixed [APPEAL]. */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  // SECURITY: auth required — resolve the user before anything else (§10)
  const supabase = await createUserClient();
  const user = await getRequestUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const appeal = buildAppealReport(user.id, parsed.data.text);
  if (!appeal.ok) return NextResponse.json({ error: appeal.error }, { status: 400 });

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles").select("status").eq("id", user.id).single();
  if (profile?.status !== "suspended") {
    return NextResponse.json({ error: "Only suspended accounts can appeal." }, { status: 403 });
  }

  if (!(await allow("appeal", [`user:${user.id}`]))) {
    return NextResponse.json({ error: "You've already sent an appeal today." }, { status: 429 });
  }

  const { error } = await admin.from("reports").insert(appeal.report);
  if (error) {
    console.error("appeal insert failed", { userId: user.id, error });
    return NextResponse.json({ error: "Couldn't send your appeal. Try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
