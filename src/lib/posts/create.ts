import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { queueStorageDeletion } from "@/lib/cron/storage";
import { serverEnv } from "@/lib/env";
import { stripJpegMetadata } from "@/lib/media/jpeg";
import { moderateImage, type SightengineCreds } from "@/lib/media/moderation";
import { MAX_IMAGE_BYTES, kindsCountedWith, type PostKind } from "@/lib/posts/input";

export const PUBLIC_BUCKET = "post-media";
export const REVIEW_BUCKET = "pending-review";

export const NUDITY_ERROR = "One of your photos can't be posted. SlydThru doesn't allow nudity.";
const UNREADABLE_ERROR = "Couldn't read one of your photos. Try a different one.";
const TOO_BIG_ERROR = "Each photo must be under 5 MB.";
const DAY_MS = 24 * 60 * 60 * 1000;

/** Posts of one kind (board kinds together) by this user in the last 24h, any status (matches the posts_limit trigger). */
export async function postsToday(admin: SupabaseClient, userId: string, kind: PostKind = "offer"): Promise<number> {
  const since = new Date(Date.now() - DAY_MS).toISOString();
  const { count } = await admin
    .from("posts").select("id", { count: "exact", head: true })
    .eq("author_id", userId).in("kind", [...kindsCountedWith(kind)]).gt("created_at", since);
  return count ?? 0;
}

export type PreparedImages =
  | { ok: true; images: Uint8Array[]; held: boolean }
  | { ok: false; error: string };

function sightengineCreds(): SightengineCreds | null {
  const apiUser = serverEnv.sightengineUser();
  const apiSecret = serverEnv.sightengineSecret();
  return apiUser && apiSecret ? { apiUser, apiSecret } : null;
}

/**
 * §10 media pipeline: magic bytes → strip EXIF → nudity scan. Explicit photos
 * reject the post. A scan that errors holds the post for review (fail closed).
 */
export async function prepareImages(files: File[]): Promise<PreparedImages> {
  const images: Uint8Array[] = [];
  for (const file of files) {
    if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: TOO_BIG_ERROR };
    // SECURITY: magic-byte check + EXIF/GPS strip happen here, server-side.
    const stripped = stripJpegMetadata(new Uint8Array(await file.arrayBuffer()));
    if (!stripped) return { ok: false, error: UNREADABLE_ERROR };
    images.push(stripped);
  }
  const creds = sightengineCreds();
  const verdicts = await Promise.all(images.map((img) => moderateImage(img, creds)));
  if (verdicts.includes("blocked")) return { ok: false, error: NUDITY_ERROR };
  return { ok: true, images, held: verdicts.includes("error") };
}

/** Uploads all photos or none. Returns their storage paths. */
export async function uploadImages(
  admin: SupabaseClient,
  bucket: string,
  prefix: string,
  images: Uint8Array[],
): Promise<string[] | null> {
  const paths: string[] = [];
  for (const [i, image] of images.entries()) {
    const path = `${prefix}/${i}.jpg`;
    const { error } = await admin.storage
      .from(bucket)
      .upload(path, image, { contentType: "image/jpeg", upsert: false });
    if (error) {
      console.error("post image upload failed", { bucket, error: error.message });
      await removeImages(admin, bucket, paths);
      return null;
    }
    paths.push(path);
  }
  return paths;
}

export async function removeImages(admin: SupabaseClient, bucket: string, paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await admin.storage.from(bucket).remove(paths);
  if (!error) return;
  console.error("post image cleanup failed", { bucket, error: error.message });
  await queueStorageDeletion(admin, bucket, paths);
}
