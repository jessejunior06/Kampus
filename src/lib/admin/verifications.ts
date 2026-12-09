import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { VERIFICATION_BUCKET } from "@/lib/verification/review";

// SECURITY: service-role reads. Every caller must have passed requireAdminPage() first (§9).

const SIGNED_URL_SECONDS = 300; // §10: signed URLs live 5 minutes
const PENDING_LIMIT = 50;

export type PendingSubmission = {
  id: string;
  userId: string;
  createdAt: string;
  name: string;
  campus: string | null;
  memberSince: string;
  imageUrl: string | null;
  openReports: number;
  timesBlocked: number;
};

type Row = {
  id: string;
  user_id: string;
  document_path: string | null;
  created_at: string;
  person: { display_name: string; created_at: string; campus: { name: string } | null } | null;
};

async function countOpenReports(userId: string): Promise<number> {
  const admin = createAdminClient();
  const { data: posts } = await admin.from("posts").select("id").eq("author_id", userId).returns<{ id: string }[]>();
  const targets = [userId, ...(posts ?? []).map((p) => p.id)];
  const { count } = await admin.from("reports").select("id", { count: "exact", head: true })
    .in("target_id", targets).in("status", ["open", "reviewing"]);
  return count ?? 0;
}

async function countBlocks(userId: string): Promise<number> {
  const { count } = await createAdminClient().from("blocks")
    .select("blocker_id", { count: "exact", head: true }).eq("blocked_id", userId);
  return count ?? 0;
}

async function signedUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data } = await createAdminClient().storage.from(VERIFICATION_BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  return data?.signedUrl ?? null;
}

/** §9 /admin/tier1: pending submissions, oldest first, with what §3's criteria need to decide. */
export async function loadPendingSubmissions(): Promise<PendingSubmission[]> {
  const { data, error } = await createAdminClient().from("verification_submissions")
    .select("id, user_id, document_path, created_at, person:profiles!user_id(display_name, created_at, campus:campuses(name))")
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(PENDING_LIMIT)
    .returns<Row[]>();
  if (error) throw new Error(`pending submissions failed: ${error.code}`);

  return Promise.all((data ?? []).map(async (row) => ({
    id: row.id,
    userId: row.user_id,
    createdAt: row.created_at,
    name: row.person?.display_name ?? "Deleted account",
    campus: row.person?.campus?.name ?? null,
    memberSince: row.person?.created_at ?? row.created_at,
    imageUrl: await signedUrl(row.document_path),
    openReports: await countOpenReports(row.user_id),
    timesBlocked: await countBlocks(row.user_id),
  })));
}
