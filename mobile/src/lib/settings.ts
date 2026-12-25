import { api, postJson } from "./api";
import { supabase } from "./supabase";

export type Settings = {
  username: string | null; nextUsernameChange: string | null; twoFactorOn: boolean; isAdmin: boolean;
  sessions: { id: string; device: string; lastActive: string; isCurrent: boolean }[];
};
export type TotpSetup = { factorId: string; secret: string; uri: string };

export const loadSettings = () => api<Settings>("/api/settings");
export const changeUsername = (username: string) => postJson("/api/profile/username", { username }, "PUT");
export const revokeSession = (sessionId: string) => postJson("/api/settings/sessions", { action: "revoke", id: sessionId });
export const logoutAll = () => postJson("/api/settings/sessions", { action: "logout_all" });
export const turnOffTwoFactor = () => api("/api/auth/mfa", { method: "DELETE" });

const GENERIC = "Couldn't reach the server. Check your connection and try again.";

/**
 * Starts authenticator setup on this phone's own session, as the website's /api/auth/mfa
 * does: half-finished setups are dropped so only one key is ever live. Confirming it with
 * a code (below) also raises this phone's sign-in to two-factor, which the database then requires.
 * SECURITY: the secret is shown once and never stored or logged (§10).
 */
export async function startTwoFactor(): Promise<TotpSetup | { error: string }> {
  const { data: factors, error } = await supabase.auth.mfa.listFactors();
  if (error || !factors) return { error: GENERIC };
  if (factors.totp.length > 0) return { error: "Two-factor is already on." };
  const stale = factors.all.filter((f) => f.factor_type === "totp" && f.status === "unverified");
  await Promise.all(stale.map((f) => supabase.auth.mfa.unenroll({ factorId: f.id })));
  const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "SlydThru" });
  if (enrollError || !data) return { error: GENERIC };
  return { factorId: data.id, secret: data.totp.secret, uri: data.totp.uri };
}

export async function confirmTwoFactor(factorId: string, code: string): Promise<string | null> {
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  return error ? "That code didn't work. Check the time on your phone and try again." : null;
}
