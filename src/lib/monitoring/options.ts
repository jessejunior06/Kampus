import { scrubBreadcrumb, scrubEvent } from "./scrub";

/** Same-origin path the browser sends errors to; the server forwards them to Sentry (no CSP change). */
export const SENTRY_TUNNEL_PATH = "/monitoring";

/**
 * Sentry options shared by the browser, Node and edge runtimes. Errors only: no tracing,
 * no session replay, no logs. Off when NEXT_PUBLIC_SENTRY_DSN is unset.
 */
export function sentryOptions() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  return {
    dsn,
    enabled: Boolean(dsn),
    environment: process.env.NODE_ENV,
    // SECURITY: no PII to Sentry (§10) — no IPs, cookies or headers, and every event is scrubbed.
    sendDefaultPii: false,
    maxBreadcrumbs: 30,
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  };
}
