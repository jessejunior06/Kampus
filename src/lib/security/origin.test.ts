import { afterEach, describe, expect, test, vi } from "vitest";
import { isSameOrigin } from "./origin";

const req = (url: string, origin?: string) =>
  new Request(url, { method: "POST", headers: origin ? { origin } : {} });

describe("isSameOrigin", () => {
  test("accepts a matching Origin header", () => {
    expect(isSameOrigin(req("https://kampus.app/api/x", "https://kampus.app"))).toBe(true);
  });
  test("rejects a different origin", () => {
    expect(isSameOrigin(req("https://kampus.app/api/x", "https://evil.example"))).toBe(false);
  });
  test("rejects a missing Origin header", () => {
    expect(isSameOrigin(req("https://kampus.app/api/x"))).toBe(false);
  });
  test("rejects a lookalike subdomain", () => {
    expect(isSameOrigin(req("https://kampus.app/api/x", "https://kampus.app.evil.example"))).toBe(false);
  });
  afterEach(() => vi.unstubAllEnvs());
  test("treats an empty APP_ORIGIN (blank line in .env) as unset", () => {
    vi.stubEnv("APP_ORIGIN", "");
    expect(isSameOrigin(req("http://localhost:3000/api/x", "http://localhost:3000"))).toBe(true);
  });
  test("uses APP_ORIGIN when it is set", () => {
    vi.stubEnv("APP_ORIGIN", "https://kampus.app");
    expect(isSameOrigin(req("http://internal:8080/api/x", "https://kampus.app"))).toBe(true);
    expect(isSameOrigin(req("http://internal:8080/api/x", "http://internal:8080"))).toBe(false);
  });
});

describe("isSameOrigin with an app token", () => {
  // A made-up token, built here so no JWT-looking string sits in the repo.
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const token = `${part({ alg: "HS256" })}.${part({ sub: "u1" })}.c2ln`;
  test("a request signed in by bearer token needs no Origin (CSRF can't attach it)", () => {
    const r = new Request("https://kampus.app/api/x", { method: "POST", headers: { authorization: `Bearer ${token}` } });
    expect(isSameOrigin(r)).toBe(true);
  });
  test("a malformed Authorization header doesn't skip the check", () => {
    const r = new Request("https://kampus.app/api/x", { method: "POST", headers: { authorization: "Bearer nope" } });
    expect(isSameOrigin(r)).toBe(false);
  });
});
