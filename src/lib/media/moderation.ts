// §2/§10: image moderation via Sightengine's nudity model. FAIL CLOSED: any
// error, missing credentials or unexpected answer is "error", and the caller
// holds the upload for manual review instead of publishing it.

const ENDPOINT = "https://api.sightengine.com/1.0/check.json";
const MODEL = "nudity-2.1";
/** Explicit classes only; "suggestive" stays allowed (clothing listings). */
const BLOCKING_CLASSES = ["sexual_activity", "sexual_display", "erotica"] as const;
const BLOCK_AT = 0.5;

export type Verdict = "ok" | "blocked" | "error";
export type SightengineCreds = { apiUser: string; apiSecret: string };
type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/** Reads a Sightengine JSON answer. Unknown shapes are errors, never "ok". */
export function readVerdict(json: unknown): Verdict {
  if (!json || typeof json !== "object") return "error";
  const { status, nudity } = json as { status?: unknown; nudity?: Record<string, unknown> };
  if (status !== "success" || !nudity || typeof nudity !== "object") return "error";
  const scores = BLOCKING_CLASSES.map((k) => nudity[k]);
  if (scores.some((s) => typeof s !== "number" || Number.isNaN(s))) return "error";
  return (scores as number[]).some((s) => s >= BLOCK_AT) ? "blocked" : "ok";
}

/** Scans one image. Never throws. */
export async function moderateImage(
  image: Uint8Array,
  creds: SightengineCreds | null,
  fetchImpl: FetchLike = fetch,
): Promise<Verdict> {
  if (!creds) return "error";
  const body = new FormData();
  body.append("media", new Blob([image as BlobPart], { type: "image/jpeg" }), "image.jpg");
  body.append("models", MODEL);
  body.append("api_user", creds.apiUser);
  body.append("api_secret", creds.apiSecret);
  try {
    const res = await fetchImpl(ENDPOINT, { method: "POST", body });
    if (!res.ok) return "error";
    return readVerdict(await res.json());
  } catch {
    return "error";
  }
}
