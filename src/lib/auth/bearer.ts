// Sign-in by token for the mobile app (docs/mobile-plan.md, approved 2026-12-21).
// The website keeps its httpOnly session cookie; the app sends
// `Authorization: Bearer <Supabase access token>` instead. A request with a token is
// signed in by the token only: its cookies are ignored ("either, never both").
// SECURITY: tokens are never logged. Shape checks here are not verification: the
// token is verified by Supabase (auth.getUser(token)) before anything trusts it.

const JWT_SHAPE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const MAX_TOKEN = 4096;

/** The bearer token on this request, if it looks like a JWT; otherwise null. */
export function readBearer(headers: Headers): string | null {
  const value = headers.get("authorization");
  if (!value) return null;
  const match = /^bearer\s+(\S+)$/i.exec(value.trim());
  const token = match?.[1];
  if (!token || token.length > MAX_TOKEN || !JWT_SHAPE.test(token)) return null;
  return token;
}

function claimAal(token: string): string | null {
  try {
    const payload = token.split(".")[1];
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof json?.aal === "string" ? json.aal : null;
  } catch {
    return null;
  }
}

type Factor = { status?: string };

/**
 * The 2FA levels for a token Supabase has already verified, in the shape
 * needsSecondFactor() expects: an account with a verified authenticator needs aal2.
 */
export function bearerAssurance(token: string, factors: readonly Factor[] | undefined) {
  const currentLevel = claimAal(token) === "aal2" ? "aal2" : "aal1";
  const nextLevel = (factors ?? []).some((f) => f.status === "verified") ? "aal2" : "aal1";
  return { currentLevel, nextLevel };
}
