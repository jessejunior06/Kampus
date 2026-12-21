import { describe, expect, test } from "vitest";
import {
  hardenCookieOptions,
  isPublicPath,
  isSecondFactorPath,
  isValidCode,
  needsSecondFactor,
  nextPathAfterSignIn,
  normaliseCode,
  safeNext,
} from "./flow";

describe("normaliseCode / isValidCode", () => {
  test("strips spaces and dashes a user may paste", () => {
    expect(normaliseCode(" 123 456 ")).toBe("123456");
    expect(normaliseCode("123-456")).toBe("123456");
  });

  test("accepts 6 to 8 digits only", () => {
    expect(isValidCode("123456")).toBe(true);
    expect(isValidCode("12345678")).toBe(true);
    expect(isValidCode("12345")).toBe(false);
    expect(isValidCode("123456789")).toBe(false);
    expect(isValidCode("12a456")).toBe(false);
  });
});

describe("nextPathAfterSignIn", () => {
  test("sends a user with no profile to onboarding", () => {
    expect(nextPathAfterSignIn(null)).toBe("/onboarding");
  });

  test("sends a user with a profile home", () => {
    expect(nextPathAfterSignIn({ status: "active" })).toBe("/");
  });

  test("sends suspended and banned users to the hold screen", () => {
    expect(nextPathAfterSignIn({ status: "suspended" })).toBe("/suspended");
    expect(nextPathAfterSignIn({ status: "banned" })).toBe("/suspended");
  });

  test("sends a deleted account to the restore screen, not onboarding", () => {
    // The row still exists during the 30-day grace, so onboarding can't recreate it.
    expect(nextPathAfterSignIn({ status: "deleted" })).toBe("/restore");
  });

  test("asks an active account made before usernames to pick one", () => {
    expect(nextPathAfterSignIn({ status: "active", username: null })).toBe("/username");
    expect(nextPathAfterSignIn({ status: "active", username: "ama.k" })).toBe("/");
    // Suspended accounts go to the hold screen first.
    expect(nextPathAfterSignIn({ status: "suspended", username: null })).toBe("/suspended");
  });
});

describe("needsSecondFactor", () => {
  test("only when the account has an authenticator and this session hasn't used it", () => {
    expect(needsSecondFactor({ currentLevel: "aal1", nextLevel: "aal2" })).toBe(true);
    expect(needsSecondFactor({ currentLevel: "aal2", nextLevel: "aal2" })).toBe(false);
    expect(needsSecondFactor({ currentLevel: "aal1", nextLevel: "aal1" })).toBe(false);
    expect(needsSecondFactor(null)).toBe(false);
  });
});

describe("isSecondFactorPath", () => {
  test("the code screen, its API, logging out and public pages stay reachable", () => {
    for (const path of ["/login/2fa", "/api/auth/mfa", "/api/auth/logout", "/terms", "/privacy", "/sw.js"]) {
      expect(isSecondFactorPath(path), path).toBe(true);
    }
  });

  test("everything else waits for the code", () => {
    for (const path of ["/", "/profile", "/api/posts", "/api/settings/sessions", "/login/2faX"]) {
      expect(isSecondFactorPath(path), path).toBe(false);
    }
  });
});

describe("safeNext", () => {
  test("keeps a same-site relative path", () => {
    expect(safeNext("/chats/abc")).toBe("/chats/abc");
  });

  test("rejects open redirects and junk", () => {
    expect(safeNext("//evil.com")).toBe("/");
    expect(safeNext("https://evil.com")).toBe("/");
    expect(safeNext("/\\evil.com")).toBe("/");
    expect(safeNext(undefined)).toBe("/");
    expect(safeNext("/login")).toBe("/");
  });
});

describe("isPublicPath", () => {
  test("login, style and API routes need no session", () => {
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/style")).toBe(true);
    expect(isPublicPath("/api/auth/otp")).toBe(true);
  });

  test("the app's human-check page is public (it runs before sign-in)", () => {
    expect(isPublicPath("/turnstile")).toBe(true);
    expect(isPublicPath("/turnstiles")).toBe(false);
  });

  test("the Terms and Privacy pages are public", () => {
    expect(isPublicPath("/terms")).toBe(true);
    expect(isPublicPath("/privacy")).toBe(true);
  });

  test("the PWA files browsers fetch without cookies are public", () => {
    expect(isPublicPath("/sw.js")).toBe(true);
    expect(isPublicPath("/manifest.webmanifest")).toBe(true);
    expect(isPublicPath("/icons/192")).toBe(true);
    expect(isPublicPath("/sw.jsx")).toBe(false);
  });

  test("app screens need a session", () => {
    expect(isPublicPath("/")).toBe(false);
    expect(isPublicPath("/chats")).toBe(false);
    expect(isPublicPath("/onboarding")).toBe(false);
    expect(isPublicPath("/loginx")).toBe(false);
  });
});

describe("hardenCookieOptions", () => {
  test("forces httpOnly and SameSite=Lax, Secure in production", () => {
    expect(hardenCookieOptions({ path: "/", maxAge: 10, httpOnly: false }, true)).toEqual({
      path: "/",
      maxAge: 10,
      httpOnly: true,
      sameSite: "lax",
      secure: true,
    });
  });

  test("allows http on localhost in development", () => {
    expect(hardenCookieOptions({}, false)).toMatchObject({ httpOnly: true, secure: false, path: "/" });
  });
});
