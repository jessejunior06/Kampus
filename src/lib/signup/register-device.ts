import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fingerprintOutcome, type FingerprintAction } from "./guards";

/**
 * §4: record the device and, at 3+ accounts, suspend for admin review.
 * Fingerprint is a signal only. A failure here is logged and does not
 * block signup.
 */
export async function registerDevice(
  admin: SupabaseClient,
  userId: string,
  fingerprintHash: string,
): Promise<{ suspended: boolean }> {
  const { error: fpError } = await admin
    .from("device_fingerprints")
    .upsert(
      { user_id: userId, fingerprint_hash: fingerprintHash, last_seen: new Date().toISOString() },
      { onConflict: "user_id,fingerprint_hash" },
    );
  if (fpError) {
    console.error("device_fingerprints upsert failed", { userId, error: fpError });
    return { suspended: false };
  }

  const { data, error } = await admin
    .rpc("check_fingerprint", { fingerprint_hash: fingerprintHash })
    .single<{ user_count: number; action: FingerprintAction }>();
  if (error || !data) {
    console.error("check_fingerprint failed", { userId, error });
    return { suspended: false };
  }

  const outcome = fingerprintOutcome(userId, data.action);
  if (!outcome.suspend || !outcome.report) return { suspended: false };

  const { error: suspendError } = await admin
    .from("profiles")
    .update({ status: "suspended" })
    .eq("id", userId);
  if (suspendError) {
    console.error("suspend after fingerprint flag failed", { userId, error: suspendError });
  }
  const { error: reportError } = await admin.from("reports").insert(outcome.report);
  if (reportError) {
    console.error("fingerprint report insert failed", { userId, error: reportError });
  }
  return { suspended: !suspendError };
}
