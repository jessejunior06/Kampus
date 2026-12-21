import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { bearerAssurance, readBearer } from "@/lib/auth/bearer";
import { hardenCookieOptions, isPublicPath, isSecondFactorPath, needsSecondFactor } from "@/lib/auth/flow";

const IS_PRODUCTION = process.env.NODE_ENV === "production";

/**
 * Refreshes the Supabase session cookie on every request and sends signed-out
 * visitors to /login. Fails closed: without Supabase config nobody is signed in.
 */
export async function middleware(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let res = NextResponse.next({ request: req });
  let signedIn = false;
  let secondFactorDue = false;
  const { pathname } = req.nextUrl;
  // The mobile app signs in by bearer token, on API routes only (docs/mobile-plan.md).
  // Pages stay cookie-only. A request with a token ignores its cookies.
  const token = pathname.startsWith("/api/") ? readBearer(req.headers) : null;

  if (url && anonKey && token) {
    // SECURITY: the token is verified by Supabase here, and again by each route.
    const supabase = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data } = await supabase.auth.getUser(token);
    signedIn = Boolean(data.user);
    if (data.user) secondFactorDue = needsSecondFactor(bearerAssurance(token, data.user.factors));
  } else if (url && anonKey) {
    const supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          toSet.forEach(({ name, value, options }) =>
            res.cookies.set(name, value, hardenCookieOptions(options, IS_PRODUCTION)),
          );
        },
      },
    });
    const { data } = await supabase.auth.getUser();
    signedIn = Boolean(data.user);
    if (signedIn) {
      // Reads the session's own token; no extra network call.
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      secondFactorDue = needsSecondFactor(aal);
    }
  }

  // SECURITY: 2FA (§9, §10) — an account with an authenticator can't use the app until
  // this session has entered a code. The database refuses it too (migration 17).
  if (secondFactorDue && !isSecondFactorPath(pathname)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Enter the code from your authenticator app first." }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login/2fa", req.url));
  }
  if (signedIn && pathname === "/login") {
    return NextResponse.redirect(new URL("/", req.url));
  }
  // The app gets a plain 401 rather than a redirect to the login page.
  if (token && !signedIn && !isPublicPath(pathname)) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }
  if (!signedIn && !isPublicPath(pathname)) {
    const login = new URL("/login", req.url);
    if (pathname !== "/") login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }
  return res;
}

export const config = {
  // /monitoring is the Sentry tunnel: errors from signed-out pages must reach it too.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|monitoring|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
