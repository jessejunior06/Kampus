import * as Sentry from "@sentry/nextjs";
import { SENTRY_TUNNEL_PATH, sentryOptions } from "@/lib/monitoring/options";

// Browser errors go to our own /monitoring route, so the CSP needs no Sentry host.
Sentry.init({ ...sentryOptions(), tunnel: { path: SENTRY_TUNNEL_PATH } });

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
