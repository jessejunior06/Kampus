import { supabase } from "./supabase";

export type Campus = { id: string; name: string };

/** Active campuses, A to Z. campuses_read RLS lets any signed-in student read them (§6). */
export async function loadCampuses(): Promise<Campus[]> {
  const { data, error } = await supabase.from("campuses").select("id, name").eq("is_active", true).order("name");
  return error ? [] : (data ?? []);
}
