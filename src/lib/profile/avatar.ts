// Profile photos (migration 23). Files live in the public `avatars` bucket after the
// §10 media pipeline; profiles.avatar_path holds the path inside that bucket.

export const AVATAR_BUCKET = "avatars";
/** Matches the bucket's file_size_limit. Photos are re-encoded to 512px first, so this is generous. */
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
/** Long edge of the re-encoded photo, in pixels. */
export const AVATAR_EDGE = 512;

export const AVATAR_ERRORS = {
  tooBig: "That photo is too big. Pick one under 2 MB.",
  unchecked: "Couldn't check that photo right now. Try again later.",
  limit: "You've changed your photo a lot today. Try again tomorrow.",
  upload: "Couldn't upload your photo. Check your connection and try again.",
} as const;

/** Public URL of a profile photo, or undefined when there's none (or the path is odd). */
export function avatarUrl(supabaseUrl: string, path: string | null | undefined): string | undefined {
  if (!path || path.startsWith("/") || path.split("/").some((part) => part === ".." || part === "")) return undefined;
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${supabaseUrl}/storage/v1/object/public/${AVATAR_BUCKET}/${encoded}`;
}
