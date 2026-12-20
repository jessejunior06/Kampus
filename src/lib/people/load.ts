import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NO_CONNECTION, suggestionDetail, type Connection, type ListPerson } from "./connection";
import { serverEnv } from "@/lib/env";
import { avatarUrl } from "@/lib/profile/avatar";

// Both take the signed-in user's client: the RPCs are SECURITY INVOKER, so RLS applies (§6).

type StateRow = { i_added: boolean; they_added: boolean; conversation_id: string | null };

/** Where the viewer stands with `otherId` (connection_state, migration 21). */
export async function loadConnection(supabase: SupabaseClient, otherId: string): Promise<Connection> {
  const { data, error } = await supabase.rpc("connection_state", { p_user: otherId });
  if (error) throw new Error(`connection_state failed: ${error.message}`);
  const row = ((data ?? []) as StateRow[])[0];
  if (!row) return NO_CONNECTION;
  return { iAdded: row.i_added, theyAdded: row.they_added, conversationId: row.conversation_id };
}

type PersonRow = { id: string; username: string | null; display_name: string; campus_name: string | null; avatar_path: string | null };

/** People who added the viewer and haven't been added back (added_me, migration 21). */
export async function loadAddedYou(supabase: SupabaseClient, limit = 50): Promise<ListPerson[]> {
  const { data, error } = await supabase.rpc("added_me", { p_limit: limit });
  if (error) throw new Error(`added_me failed: ${error.message}`);
  return ((data ?? []) as PersonRow[]).map((r) => ({
    id: r.id, username: r.username, displayName: r.display_name, detail: r.campus_name,
    avatarUrl: avatarUrl(serverEnv.supabaseUrl(), r.avatar_path),
  }));
}

/**
 * People you may know (suggest_people, migration 22): 3+ mutual friends, then your campus.
 * SECURITY DEFINER in the database; it returns public profile fields and a count only.
 */
export async function loadSuggestions(supabase: SupabaseClient): Promise<ListPerson[]> {
  const { data, error } = await supabase.rpc("suggest_people", { p_limit: 20 });
  if (error) throw new Error(`suggest_people failed: ${error.message}`);
  return ((data ?? []) as (PersonRow & { mutuals: number })[]).map((r) => ({
    id: r.id, username: r.username, displayName: r.display_name, detail: suggestionDetail(r.mutuals, r.campus_name),
    avatarUrl: avatarUrl(serverEnv.supabaseUrl(), r.avatar_path),
  }));
}

/** How many people are waiting to be added back, for the badge. Stops at 10: it shows "9+". */
export async function loadAddedYouCount(supabase: SupabaseClient): Promise<number> {
  return (await loadAddedYou(supabase, 10)).length;
}
