// Pure helpers for the email-OTP sign-in flow. Imported by middleware
// (edge), API routes and pages, so nothing here may touch Node or React.

const CODE_PATTERN = /^\d{6,8}$/;
// The PWA files hold no user data; browsers fetch them without cookies.
const PUBLIC_PATHS = ["/login", "/style", "/sw.js", "/manifest.webmanifest", "/icons"] as const;

export type CookieOptions = {
  path?: string;
  maxAge?: number;
  expires?: Date;
  domain?: string;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "lax" | "strict" | "none" | boolean;
};

/** Removes spaces and dashes a user may paste with the code. */
export function normaliseCode(raw: string): string {
  return raw.replace(/[\s-]/g, "");
}

/** Supabase email OTPs are 6 digits by default (configurable up to 8 here). */
export function isValidCode(code: string): boolean {
  return CODE_PATTERN.test(code);
}

/**
 * Where a signed-in user belongs: onboarding until a profile exists, the
 * hold screen if the account isn't active, otherwise home.
 */
export function nextPathAfterSignIn(profile: { status: string } | null): string {
  if (!profile) return "/onboarding";
  return profile.status === "active" ? "/" : "/suspended";
}

/** Only same-site relative paths; anything else goes home (no open redirects). */
export function safeNext(raw: string | undefined | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return "/";
  if (raw === "/login" || raw.startsWith("/login?")) return "/";
  return raw;
}

/** Pages reachable without a session. API routes do their own auth checks. */
export function isPublicPath(pathname: string): boolean {
  if (pathname.startsWith("/api/")) return true;
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

// SECURITY: session cookies are httpOnly, SameSite=Lax, Secure in production (§10).
// Kampus never reads the session from browser JS, so httpOnly costs nothing.
export function hardenCookieOptions(options: CookieOptions, isProduction: boolean): CookieOptions {
  return {
    ...options,
    path: options.path ?? "/",
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction,
  };
}
