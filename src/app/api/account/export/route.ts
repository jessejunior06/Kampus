import { guardSignedIn } from "@/lib/account/guard";
import { collectExport } from "@/lib/account/export";
import { buildExportZip } from "@/lib/account/export-zip";
import { fail } from "@/lib/posts/engagement-route";
import { allow } from "@/lib/rate-limit";
import { createUserClient } from "@/lib/supabase/server";

/** §9 "Download my data — zipped JSON". GET so the browser saves it as a file. */
export async function GET(req: Request) {
  const guard = await guardSignedIn(req);
  if (!guard.ok) return guard.res;
  if (!(await allow("export", [guard.userId]))) {
    return fail("You've downloaded your data a few times today. Try again tomorrow.", 429);
  }
  try {
    // SECURITY: user client — RLS limits every section to this user's own rows (§6)
    const sections = await collectExport(await createUserClient(), guard.userId);
    const now = new Date();
    const zip = buildExportZip(sections, now);
    return new Response(new Uint8Array(zip), {
      headers: {
        "content-type": "application/zip",
        "content-disposition": `attachment; filename="slydthru-data-${now.toISOString().slice(0, 10)}.zip"`,
        "cache-control": "no-store",
      },
    });
  } catch (err) {
    // SECURITY: no user data in logs (§10) — the section names are enough.
    console.error("data export failed", { error: err instanceof Error ? err.message : "unknown" });
    return fail("Couldn't build your download. Try again in a minute.", 500);
  }
}
