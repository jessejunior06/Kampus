import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { loadProfile } from "./browse";
import { supabase } from "./supabase";
import type { ProfileBundle } from "./types";

/** Your own profile, reloaded each time the screen comes back into view (after an edit page). */
export function useOwnProfile() {
  const [data, setData] = useState<ProfileBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return setError("Sign in first.");
    const res = await loadProfile(session.user.id);
    if (res.ok) { setData(res.data); setError(null); } else setError(res.error);
  }, []);
  useFocusEffect(useCallback(() => { void reload(); }, [reload]));
  return { data, error, reload };
}
