/**
 * SECURITY: CSRF (§10) — state-changing API routes require an Origin header
 * that matches this app. APP_ORIGIN overrides the request URL's origin when
 * running behind a proxy that rewrites the host.
 */
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  // `||` not `??`: a blank `APP_ORIGIN=` line in .env means unset.
  const expected = process.env.APP_ORIGIN || new URL(req.url).origin;
  return origin === expected;
}
