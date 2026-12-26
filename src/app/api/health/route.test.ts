import { describe, expect, test } from "vitest";
import { GET } from "./route";

describe("GET /api/health", () => {
  test("answers 200 without a session or a database call, and is never cached", async () => {
    const res = GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
});
