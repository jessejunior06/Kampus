import { api } from "./api";
import { photoFile } from "./photo";
import { loadComposeInfo } from "./posting";
import { supabase } from "./supabase";

export type VerifyState = {
  tier: number;
  latest: { status: "pending" | "approved" | "rejected"; reviewNotes: string | null } | null;
};

/** Your tier and latest submission. vs_read_own RLS: only ever your own (§6). */
export async function loadVerifyState(): Promise<VerifyState | null> {
  const [info, latest] = await Promise.all([
    loadComposeInfo(),
    supabase.from("verification_submissions").select("status, review_notes")
      .order("created_at", { ascending: false }).limit(1)
      .maybeSingle<{ status: "pending" | "approved" | "rejected"; review_notes: string | null }>(),
  ]);
  if (!info.ok || latest.error) return null;
  return {
    tier: info.data.tier,
    latest: latest.data ? { status: latest.data.status, reviewNotes: latest.data.review_notes } : null,
  };
}

/** The student ID photo. The server re-encodes it into the private bucket; an admin deletes it within 24h (§3). */
export function submitDocument(uri: string) {
  const form = new FormData();
  form.append("document", photoFile(uri));
  return api("/api/verification", { method: "POST", body: form });
}
