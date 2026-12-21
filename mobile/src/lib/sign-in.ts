import type { AppSession } from "@/lib/auth/app-session";
import { isValidCode, normaliseCode } from "@/lib/auth/flow";
import { postJson, type ApiResult } from "./api";
import { installIdHash } from "./install-id";
import { supabase } from "./supabase";

export type Intent = "login" | "signup";

/** Emails a sign-in code (§4: the server checks Turnstile, the email blocklist and limits). */
export async function sendCode(email: string, turnstileToken: string, intent: Intent): Promise<ApiResult<unknown>> {
  // The install ID stands in for the website's browser fingerprint (§4); only its hash is sent.
  const visitorId = await installIdHash();
  return postJson("/api/auth/otp", { email: email.trim(), turnstileToken, visitorId, intent });
}

type Verified = { next: string; session: AppSession | null };

/** Checks the emailed code; on success the session goes into the phone's secure storage. */
export async function verifyCode(email: string, rawCode: string): Promise<{ ok: true; next: string } | { ok: false; error: string }> {
  const code = normaliseCode(rawCode);
  if (!isValidCode(code)) return { ok: false, error: "Enter the code from your email." };
  const res = await postJson<Verified>("/api/auth/verify", { email: email.trim(), code, client: "app" });
  if (!res.ok) return { ok: false, error: res.error };
  if (!res.data.session) return { ok: false, error: "Couldn't sign you in. Send a new code and try again." };
  const { error } = await supabase.auth.setSession(res.data.session);
  if (error) return { ok: false, error: "Couldn't sign you in. Send a new code and try again." };
  return { ok: true, next: res.data.next };
}
