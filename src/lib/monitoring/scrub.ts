import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";

// SECURITY: no logging of message bodies, OTPs, tokens, or PII (§10) — every Sentry
// event and breadcrumb passes through here before it leaves the browser or server.

const PATTERNS: ReadonlyArray<[RegExp, string]> = [
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email]"],
  [/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[jwt]"],
  [/\b[A-Za-z0-9_-]{24,}\b/g, "[token]"],
  [/(?:\+?233|\b0)\d{9}\b/g, "[phone]"],
  [/\b\d{6}\b/g, "[code]"],
];

/** Hides emails, JWTs, long tokens, Ghanaian phone numbers and 6-digit codes. */
export function redact(text: string): string {
  return PATTERNS.reduce((out, [pattern, label]) => out.replace(pattern, label), text);
}

/** A URL without its query or hash, which can hold tokens and search text. */
export function stripQuery(url: string | undefined): string | undefined {
  return url === undefined ? undefined : url.split(/[?#]/, 1)[0];
}

const HTTP_CATEGORIES = new Set(["fetch", "xhr", "http"]);

/** Keeps page changes and network calls (method, path, status); drops logs, clicks and the rest. */
export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  const data = crumb.data ?? {};
  if (crumb.category === "navigation") {
    return { ...crumb, message: undefined, data: { from: stripQuery(data.from), to: stripQuery(data.to) } };
  }
  if (crumb.category && HTTP_CATEGORIES.has(crumb.category)) {
    return {
      ...crumb,
      message: undefined,
      data: { method: data.method, url: stripQuery(data.url), status_code: data.status_code },
    };
  }
  return null;
}

function stripUndefined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}

/**
 * Returns a copy of the event with no user, cookies, headers, request body or extra
 * data, redacted message and exception text, and only safe breadcrumbs.
 */
export function scrubEvent(event: ErrorEvent): ErrorEvent | null {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- user and extra are dropped on purpose
  const { user: _user, extra: _extra, request, ...rest } = event;
  const breadcrumbs = event.breadcrumbs
    ?.map((crumb) => scrubBreadcrumb(crumb))
    .filter((crumb): crumb is Breadcrumb => crumb !== null)
    .map((crumb) => stripUndefined(crumb));
  return stripUndefined({
    ...rest,
    message: event.message === undefined ? undefined : redact(event.message),
    request: request ? { url: stripQuery(request.url) } : undefined,
    exception: event.exception && {
      ...event.exception,
      values: event.exception.values?.map((value) => ({
        ...value,
        value: value.value === undefined ? undefined : redact(value.value),
      })),
    },
    breadcrumbs,
  });
}
