import { describe, expect, test } from "vitest";
import { refusalReason } from "./dev-otp.mjs";

const local = { NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "test-key" };

describe("dev-otp refusalReason", () => {
  test("runs locally with a valid email", () => {
    expect(refusalReason(local, "a@b.co")).toBeNull();
    expect(refusalReason({ ...local, APP_ORIGIN: "http://localhost:3000" }, "a@b.co")).toBeNull();
    expect(refusalReason({ ...local, APP_ORIGIN: "http://127.0.0.1:3000" }, "a@b.co")).toBeNull();
  });

  test("refuses in production", () => {
    expect(refusalReason({ ...local, NODE_ENV: "production" }, "a@b.co")).toMatch(/production/);
  });

  test("refuses when the app origin isn't localhost", () => {
    expect(refusalReason({ ...local, APP_ORIGIN: "https://slydthru.app" }, "a@b.co")).toMatch(/not localhost/);
    expect(refusalReason({ ...local, APP_ORIGIN: "http://localhost.evil.com" }, "a@b.co")).toMatch(/not localhost/);
    expect(refusalReason({ ...local, APP_ORIGIN: "nonsense" }, "a@b.co")).toMatch(/valid URL/);
  });

  test("refuses without keys or a proper email", () => {
    expect(refusalReason({}, "a@b.co")).toMatch(/Missing/);
    expect(refusalReason(local, "")).toMatch(/Usage/);
    expect(refusalReason(local, "not-an-email")).toMatch(/Usage/);
  });
});
