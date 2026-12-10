import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getAccount } from "@/lib/auth/account";
import { queueStorageDeletion } from "@/lib/cron/storage";
import { stripJpegMetadata } from "@/lib/media/jpeg";
import { MAX_IMAGE_BYTES } from "@/lib/posts/input";
import { isSameOrigin } from "@/lib/security/origin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";
import { VERIFICATION_BUCKET } from "@/lib/verification/review";

const PENDING = "We already have your document. We'll review it within 24 hours.";
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** §9 /verify: one student ID or enrollment letter photo, stored privately until an admin reviews it. */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return fail("Forbidden.", 403);
  // SECURITY: auth required — resolve the user before anything else (§10)
  const { user, profile } = await getAccount();
  if (!user) return fail("Sign in first.", 401);
  if (profile?.status !== "active") return fail("Your account can't do that right now.", 403);
  if (profile.tier >= 1) return fail("You're already a confirmed student.", 409);

  const form = await req.formData().catch(() => null);
  const file = form?.get("document");
  if (!(file instanceof File)) return fail("Add a photo of your student ID or enrollment letter.", 400);
  if (file.size > MAX_IMAGE_BYTES) return fail("The photo must be under 5 MB.", 400);
  // SECURITY: magic-byte check + EXIF/GPS strip, server-side (§10 media pipeline)
  const image = stripJpegMetadata(new Uint8Array(await file.arrayBuffer()));
  if (!image) return fail("Couldn't read that photo. Try a different one.", 400);

  const admin = createAdminClient();
  // SECURITY: the folder is the session user's id; the DB refuses any other folder (vs_own_folder)
  const path = `${user.id}/${randomUUID()}.jpg`;
  const { error: uploadError } = await admin.storage
    .from(VERIFICATION_BUCKET).upload(path, image, { contentType: "image/jpeg", upsert: false });
  if (uploadError) {
    console.error("verification upload failed", { error: uploadError.message });
    return fail("Couldn't upload that. Check your connection and try again.", 500);
  }

  // Inserted as the user, so RLS (vs_insert_own) applies too.
  const { error } = await (await createUserClient())
    .from("verification_submissions").insert({ user_id: user.id, document_path: path });
  if (!error) return NextResponse.json({ ok: true });

  const { error: cleanupError } = await admin.storage.from(VERIFICATION_BUCKET).remove([path]);
  if (cleanupError) {
    console.error("verification cleanup failed", { error: cleanupError.message });
    await queueStorageDeletion(admin, VERIFICATION_BUCKET, [path]);
  }
  if (error.code === "23505") return fail(PENDING, 409);
  console.error("verification insert failed", { code: error.code });
  return fail("Couldn't send that. Try again.", 500);
}
