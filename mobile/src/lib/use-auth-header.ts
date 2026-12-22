import { useEffect, useState } from "react";
import { supabase } from "./supabase";

/** The Authorization header for images the server only shows to the signed-in user (chat photos). */
export function useAuthHeader(): Record<string, string> | null {
  const [header, setHeader] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    const apply = (token: string | undefined) => setHeader(token ? { Authorization: `Bearer ${token}` } : null);
    void supabase.auth.getSession().then(({ data }) => apply(data.session?.access_token));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => apply(session?.access_token));
    return () => data.subscription.unsubscribe();
  }, []);
  return header;
}
