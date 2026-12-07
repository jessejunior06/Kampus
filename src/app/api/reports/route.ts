import { NextResponse } from "next/server";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { allow } from "@/lib/rate-limit";
import {
  parseReport, REPORT_GENERIC_ERROR, REPORT_LIMIT_ERROR, REPORT_SENT, reportErrorMessage,
} from "@/lib/safety/input";
import { createUserClient } from "@/lib/supabase/server";

/**
 * Files a report on a post, comment, message or user (§9 ReportSheet).
 * The database checks the target, writes the evidence and auto-hides (migrations 4 and 9).
 */
export async function POST(req: Request) {
  const session = await guardSession(req);
  if (!session.ok) return session.res;

  const parsed = parseReport(await req.json().catch(() => null));
  if (!parsed.ok) return fail(parsed.error, 400);
  // SECURITY: rate limit — 10 report submits per user per day (§10)
  if (!(await allow("report", [session.userId]))) return fail(REPORT_LIMIT_ERROR, 429);

  const { targetType, targetId, reason } = parsed.report;
  const supabase = await createUserClient();
  // SECURITY: ownership — reporter_id comes from the session; RLS + reports_guard check the rest (§10)
  const { error } = await supabase.from("reports").insert({
    reporter_id: session.userId, target_type: targetType, target_id: targetId, reason,
  });
  if (!error) return NextResponse.json({ ok: true, message: REPORT_SENT }, { status: 201 });

  const message = reportErrorMessage(error.message);
  if (message === REPORT_GENERIC_ERROR) console.error("report insert failed", { code: error.code });
  return fail(message, message === REPORT_GENERIC_ERROR ? 500 : 400);
}
