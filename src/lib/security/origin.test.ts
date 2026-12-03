import { describe, expect, test } from "vitest";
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
});
