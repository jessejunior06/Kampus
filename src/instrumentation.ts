import * as Sentry from "@sentry/nextjs";
import { SENTRY_TUNNEL_PATH, sentryOptions } from "@/lib/monitoring/options";

/** Starts Sentry on the server (Node and edge). Browser setup is in instrumentation-client.ts. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    Sentry.init({
      ...sentryOptions(),
      // Forwards browser errors sent to /monitoring, only for our own DSN.
      integrations: (defaults) => [...defaults, Sentry.serveTunnelIntegration({ path: SENTRY_TUNNEL_PATH })],
    });
  } else if (process.env.NEXT_RUNTIME === "edge") {
    Sentry.init(sentryOptions());
  }
}

/** Reports errors thrown while rendering pages and running route handlers. */
export const onRequestError = Sentry.captureRequestError;
