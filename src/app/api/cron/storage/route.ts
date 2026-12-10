import { NextResponse, type NextRequest } from "next/server";
import { drainStorageQueue, isCronAuthorized } from "@/lib/cron/storage";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Called every 15 minutes by the scheduler with `Authorization: Bearer $CRON_SECRET`.
 * Deletes the files the §11 database jobs queued in storage_deletions.
 */
export async function POST(req: NextRequest) {
  // SECURITY: no user session here; the shared secret is the only way in.
  if (!isCronAuthorized(req.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  try {
    const result = await drainStorageQueue(createAdminClient());
    return NextResponse.json(result);
  } catch (err) {
    console.error("storage drain aborted", { error: err instanceof Error ? err.message : "unknown" });
    return NextResponse.json({ error: "Drain failed." }, { status: 500 });
  }
}
