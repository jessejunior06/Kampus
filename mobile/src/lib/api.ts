import { supabase } from "./supabase";

// Calls the website's API routes (/api/*) as the signed-in user: the access token goes
// in the Authorization header, which the server verifies (src/lib/auth/bearer.ts).

const BASE = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/$/, "");
export const NETWORK_ERROR = "Couldn't reach Kampus. Check your connection and try again.";

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<ApiResult<T>> {
  const { data: { session } } = await supabase.auth.getSession();
  const headers = new Headers(init.headers);
  if (session) headers.set("Authorization", `Bearer ${session.access_token}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  try {
    const res = await fetch(`${BASE}${path}`, { ...init, headers });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, status: res.status, error: typeof body.error === "string" ? body.error : NETWORK_ERROR };
    return { ok: true, data: body as T };
  } catch {
    return { ok: false, status: 0, error: NETWORK_ERROR };
  }
}
