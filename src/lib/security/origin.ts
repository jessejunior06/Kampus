import { readBearer } from "@/lib/auth/bearer";

/**
 * SECURITY: CSRF (§10) — state-changing API routes require an Origin header
 * that matches this app. APP_ORIGIN overrides the request URL's origin when
 * running behind a proxy that rewrites the host.
 */
export function isSameOrigin(req: Request): boolean {
  // The mobile app signs in by bearer token, not cookie (docs/mobile-plan.md). A browser
  // never attaches that header on its own, and cross-site scripts can't add it without a
  // CORS preflight this app never allows, so CSRF doesn't apply.
  if (readBearer(req.headers)) return true;
  const origin = req.headers.get("origin");
  if (!origin) return false;
  // `||` not `??`: a blank `APP_ORIGIN=` line in .env means unset.
  if (process.env.APP_ORIGIN) return origin === process.env.APP_ORIGIN;
  if (origin === new URL(req.url).origin) return true;
  // `next dev` reports its URL as localhost even when a phone on the Wi-Fi calls it by
  // IP address. The browser sets both Host and Origin and a cross-site page can forge
  // neither, so an Origin matching the Host the caller used is still same-site
  // (the same check Next.js uses for Server Actions).
  const host = req.headers.get("host");
  return host !== null && hostOf(origin) === host;
}

function hostOf(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}
