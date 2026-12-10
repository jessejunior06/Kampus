import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Files removed per run. The queue refills every 15 minutes at most a few hundred. */
export const DRAIN_BATCH = 100;
/** After this many failures a row is left for a person to look at. */
export const MAX_ATTEMPTS = 10;
const MIN_SECRET_LENGTH = 32;
const ERROR_MAX = 200;

const digest = (value: string) => createHash("sha256").update(value).digest();

// SECURITY: the cron caller proves itself with CRON_SECRET; compared in constant time.
export function isCronAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!header || !secret || secret.length < MIN_SECRET_LENGTH) return false;
  if (!header.startsWith("Bearer ")) return false;
  return timingSafeEqual(digest(header.slice("Bearer ".length)), digest(secret));
}

type QueueRow = { id: number; bucket: string; path: string; attempts: number };
export type DrainResult = { removed: number; failed: number };

function groupByBucket(rows: readonly QueueRow[]): Map<string, QueueRow[]> {
  return rows.reduce(
    (groups, row) => groups.set(row.bucket, [...(groups.get(row.bucket) ?? []), row]),
    new Map<string, QueueRow[]>(),
  );
}

/** Hands files a failed cleanup left behind to the next drain run. */
export async function queueStorageDeletion(admin: SupabaseClient, bucket: string, paths: readonly string[]): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await admin
    .from("storage_deletions")
    .upsert(paths.map((path) => ({ bucket, path })), { onConflict: "bucket,path", ignoreDuplicates: true });
  if (error) console.error("storage queue insert failed", { bucket, error: error.message });
}

/**
 * Removes queued files through the Storage API (§11). Each bucket is one call;
 * on success its rows leave the queue, on failure they stay with attempts + 1.
 */
export async function drainStorageQueue(admin: SupabaseClient): Promise<DrainResult> {
  const { data, error } = await admin
    .from("storage_deletions")
    .select("id, bucket, path, attempts")
    .lt("attempts", MAX_ATTEMPTS)
    .order("id")
    .limit(DRAIN_BATCH);
  if (error) throw new Error(`storage queue read failed: ${error.message}`);

  let removed = 0;
  let failed = 0;
  for (const [bucket, rows] of groupByBucket((data ?? []) as QueueRow[])) {
    const { error: removeError } = await admin.storage.from(bucket).remove(rows.map((r) => r.path));
    if (removeError) {
      failed += rows.length;
      // SECURITY: no paths in logs; they contain user ids.
      console.error("storage drain failed", { bucket, error: removeError.message });
      for (const row of rows) {
        await admin.from("storage_deletions")
          .update({ attempts: row.attempts + 1, last_error: removeError.message.slice(0, ERROR_MAX) })
          .eq("id", row.id);
      }
      continue;
    }
    const { error: deleteError } = await admin.from("storage_deletions").delete().in("id", rows.map((r) => r.id));
    if (deleteError) console.error("storage queue clear failed", { bucket, error: deleteError.message });
    removed += rows.length;
  }
  return { removed, failed };
}
