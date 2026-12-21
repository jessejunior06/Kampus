// What the mobile app gets back from the server (docs/mobile-plan.md). Pure, so it's
// shared with the app and tested here.
import { nextPathAfterSignIn } from "./flow";

export type AppSession = { access_token: string; refresh_token: string; expires_at: number | null };

/**
 * The tokens the app keeps in the phone's secure storage after the email code.
 * SECURITY: only the two tokens and their expiry; never logged.
 */
export function sessionForApp(
  session: { access_token: string; refresh_token: string; expires_at?: number } | null,
): AppSession | null {
  if (!session) return null;
  return { access_token: session.access_token, refresh_token: session.refresh_token, expires_at: session.expires_at ?? null };
}

type Profile = {
  status: string; display_name: string; tier: number; username: string | null;
  deletion_requested_at: string | null;
};

export type AccountSummary = {
  /** The website path this account belongs on; the app shows the matching screen. */
  next: string;
  status: string | null;
  displayName: string | null;
  username: string | null;
  tier: number;
  deletionRequestedAt: string | null;
};

/** The signed-in person's own account state, for GET /api/account/me. */
export function accountSummary(profile: Profile | null): AccountSummary {
  return {
    next: nextPathAfterSignIn(profile),
    status: profile?.status ?? null,
    displayName: profile?.display_name ?? null,
    username: profile?.username ?? null,
    tier: profile?.tier ?? 0,
    deletionRequestedAt: profile?.deletion_requested_at ?? null,
  };
}
