import { afterEach, describe, expect, test, vi } from "vitest";
import { isSameOrigin } from "./origin";

const req = (url: string, origin?: string) =>
  new Request(url, { method: "POST", headers: origin ? { origin } : {} });

describe("isSameOrigin", () => {
  test("accepts a matching Origin header", () => {
    expect(isSameOrigin(req("https://slydthru.app/api/x", "https://slydthru.app"))).toBe(true);
  });
  test("rejects a different origin", () => {
    expect(isSameOrigin(req("https://slydthru.app/api/x", "https://evil.example"))).toBe(false);
  });
  test("rejects a missing Origin header", () => {
    expect(isSameOrigin(req("https://slydthru.app/api/x"))).toBe(false);
  });
  test("rejects a lookalike subdomain", () => {
    expect(isSameOrigin(req("https://slydthru.app/api/x", "https://slydthru.app.evil.example"))).toBe(false);
  });
  // `next dev` reports its own URL as localhost even when a phone on the Wi-Fi calls
  // it by IP address, so the Host header (the address the caller used) counts too.
  const viaHost = (url: string, host: string, origin: string) =>
    new Request(url, { method: "POST", headers: { host, origin } });
  test("accepts an Origin matching the Host header the caller used", () => {
    const r = viaHost("http://localhost:3000/api/x", "192.168.100.64:3000", "http://192.168.100.64:3000");
    expect(isSameOrigin(r)).toBe(true);
  });
  test("rejects an Origin that matches neither the Host header nor the URL", () => {
    const r = viaHost("http://localhost:3000/api/x", "192.168.100.64:3000", "http://evil.example");
    expect(isSameOrigin(r)).toBe(false);
  });
  test("rejects a malformed Origin header", () => {
    expect(isSameOrigin(viaHost("http://localhost:3000/api/x", "localhost:3000", "null"))).toBe(false);
  });
  afterEach(() => vi.unstubAllEnvs());
  test("treats an empty APP_ORIGIN (blank line in .env) as unset", () => {
    vi.stubEnv("APP_ORIGIN", "");
    expect(isSameOrigin(req("http://localhost:3000/api/x", "http://localhost:3000"))).toBe(true);
  });
  test("uses APP_ORIGIN when it is set", () => {
    vi.stubEnv("APP_ORIGIN", "https://slydthru.app");
    expect(isSameOrigin(req("http://internal:8080/api/x", "https://slydthru.app"))).toBe(true);
    expect(isSameOrigin(req("http://internal:8080/api/x", "http://internal:8080"))).toBe(false);
    const viaHost = new Request("http://internal:8080/api/x", {
      method: "POST",
      headers: { host: "evil.example", origin: "http://evil.example" },
    });
    expect(isSameOrigin(viaHost)).toBe(false);
  });
});

describe("isSameOrigin with an app token", () => {
  // A made-up token, built here so no JWT-looking string sits in the repo.
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const token = `${part({ alg: "HS256" })}.${part({ sub: "u1" })}.c2ln`;
  test("a request signed in by bearer token needs no Origin (CSRF can't attach it)", () => {
    const r = new Request("https://slydthru.app/api/x", { method: "POST", headers: { authorization: `Bearer ${token}` } });
    expect(isSameOrigin(r)).toBe(true);
  });
  test("a malformed Authorization header doesn't skip the check", () => {
    const r = new Request("https://slydthru.app/api/x", { method: "POST", headers: { authorization: "Bearer nope" } });
    expect(isSameOrigin(r)).toBe(false);
  });
});
