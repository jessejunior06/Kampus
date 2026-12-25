import { supabase } from "./supabase";

// Calls the website's API routes (/api/*) as the signed-in user: the access token goes
// in the Authorization header, which the server verifies (src/lib/auth/bearer.ts).

const BASE = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/$/, "");
export const NETWORK_ERROR = "Couldn't reach SlydThru. Check your connection and try again.";

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string; code?: string };

export const API_BASE = BASE;

/** POST a JSON body. */
export function postJson<T = unknown>(path: string, body: unknown, method = "POST"): Promise<ApiResult<T>> {
  return api<T>(path, { method, body: JSON.stringify(body) });
}

export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<ApiResult<T>> {
  const { data: { session } } = await supabase.auth.getSession();
  const headers = new Headers(init.headers);
  if (session) headers.set("Authorization", `Bearer ${session.access_token}`);
  // Before sign-in there's no token, and the sign-in routes check Origin (§10 CSRF).
  // CSRF is a browser attack; a native app states the site it talks to.
  else headers.set("Origin", BASE);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  try {
    const res = await fetch(`${BASE}${path}`, { ...init, headers });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = typeof body.error === "string" ? body.error : NETWORK_ERROR;
      return { ok: false, status: res.status, error, code: typeof body.code === "string" ? body.code : undefined };
    }
    return { ok: true, data: body as T };
  } catch {
    return { ok: false, status: 0, error: NETWORK_ERROR };
  }
}
