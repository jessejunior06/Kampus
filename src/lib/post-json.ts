export type JsonResult = { ok: boolean; status: number; data: Record<string, string> };

/** POSTs JSON to one of our own API routes. Throws only on network failure. */
export async function postJson(url: string, body: unknown, method: "POST" | "PUT" | "PATCH" | "DELETE" = "POST"): Promise<JsonResult> {
  const res = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

export const NETWORK_ERROR = "Couldn't send that. Check your connection and try again.";
