import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

// SECURITY: strict CSP on every response (§10), copied from the spec.
// img-src adds blob: for the /create photo previews (approved 2026-12-07).
// Dev builds also need 'unsafe-eval' and inline styles (React and Next.js dev
// tooling inject them); production never gets either.
const IS_DEV = process.env.NODE_ENV !== "production";
const CSP = [
  "default-src 'self'",
  ...(IS_DEV ? ["style-src 'self' 'unsafe-inline'"] : []),
  "img-src 'self' data: blob: https://*.supabase.co",
  `script-src 'self' 'unsafe-inline'${IS_DEV ? " 'unsafe-eval'" : ""} https://challenges.cloudflare.com`,
  "connect-src 'self' https://*.supabase.co https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com",
].join("; ");

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "Content-Security-Policy", value: CSP }] }];
  },
};

// Error tracking (§2). Source maps upload only when SENTRY_AUTH_TOKEN is set
// (kept in .env.local / the host's secrets, never committed).
export default withSentryConfig(nextConfig, {
  org: "kampus-h4",
  project: "javascript-nextjs",
  silent: !process.env.CI,
  telemetry: false,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
});
