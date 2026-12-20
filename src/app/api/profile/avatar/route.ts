import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";
import { prepareImages, removeImages, uploadImages } from "@/lib/posts/create";
import { fail, guardSession } from "@/lib/posts/engagement-route";
import { AVATAR_BUCKET, AVATAR_ERRORS, MAX_AVATAR_BYTES, avatarUrl } from "@/lib/profile/avatar";
import { allow } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "Couldn't save that. Check your connection and try again.";

/** The current photo's path, read with the user's own client (RLS). */
async function currentPath(userId: string): Promise<string | null> {
  const { data } = await (await createUserClient())
    .from("profiles").select("avatar_path").eq("id", userId).maybeSingle<{ avatar_path: string | null }>();
  return data?.avatar_path ?? null;
}

/** Sets your profile photo (migration 23). One JPEG in the "photo" field. */
export async function PUT(req: Request) {
  const session = await guardSession(req);
  if (!session.ok) return session.res;

  const form = await req.formData().catch(() => null);
  const file = form?.get("photo");
  if (!(file instanceof File)) return fail("Pick a photo first.", 400);
  if (file.size > MAX_AVATAR_BYTES) return fail(AVATAR_ERRORS.tooBig, 400);
  // SECURITY: rate limit photo changes per user (each one costs a moderation scan)
  if (!(await allow("avatar", [session.userId]))) return fail(AVATAR_ERRORS.limit, 429);

  // SECURITY: §10 media pipeline — magic bytes, EXIF/GPS strip, nudity scan
  const prepared = await prepareImages([file]);
  if (!prepared.ok) return fail(prepared.error, 400);
  // SECURITY: fail closed — a photo the scan couldn't check is never shown
  if (prepared.held) return fail(AVATAR_ERRORS.unchecked, 503);

  const admin = createAdminClient();
  // SECURITY: ownership — the storage folder and the row both come from the session, never the client
  const paths = await uploadImages(admin, AVATAR_BUCKET, `${session.userId}/${randomUUID()}`, prepared.images);
  if (!paths) return fail(AVATAR_ERRORS.upload, 500);

  const old = await currentPath(session.userId);
  // Service role: only server code may set avatar_path (profiles_avatar_guard, migration 23).
  const { error } = await admin.from("profiles")
    .update({ avatar_path: paths[0], updated_at: new Date().toISOString() })
    .eq("id", session.userId);
  if (error) {
    console.error("avatar save failed", { code: error.code });
    await removeImages(admin, AVATAR_BUCKET, paths);
    return fail(GENERIC_ERROR, 500);
  }
  if (old) await removeImages(admin, AVATAR_BUCKET, [old]);
  return NextResponse.json({ ok: true, avatarUrl: avatarUrl(serverEnv.supabaseUrl(), paths[0]) });
}

/** Removes your profile photo. */
export async function DELETE(req: Request) {
  const session = await guardSession(req);
  if (!session.ok) return session.res;

  const old = await currentPath(session.userId);
  if (!old) return NextResponse.json({ ok: true });
  // SECURITY: ownership — profiles_update_own RLS; the guard allows clearing your own photo
  const { error } = await (await createUserClient())
    .from("profiles").update({ avatar_path: null, updated_at: new Date().toISOString() }).eq("id", session.userId);
  if (error) {
    console.error("avatar remove failed", { code: error.code });
    return fail(GENERIC_ERROR, 500);
  }
  await removeImages(createAdminClient(), AVATAR_BUCKET, [old]);
  return NextResponse.json({ ok: true });
}
