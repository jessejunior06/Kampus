import { describe, expect, test, vi } from "vitest";
import { runStorageCron } from "./cron-storage.mjs";

const SECRET = "s".repeat(40);
const ok = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

describe("runStorageCron", () => {
  test("POSTs to the site's storage route with the bearer secret", async () => {
    const fetchImpl = ok({ removed: 3, failed: 0 });
    const result = await runStorageCron({ origin: "https://slydthru.com/", secret: SECRET, fetchImpl });
    expect(fetchImpl).toHaveBeenCalledWith("https://slydthru.com/api/cron/storage", {
      method: "POST",
      headers: { authorization: `Bearer ${SECRET}` },
    });
    expect(result).toEqual({ ok: true, message: "Storage drain: 3 removed, 0 failed." });
  });

  test("fails without the origin or a long enough secret, and never calls out", async () => {
    const fetchImpl = ok({});
    expect((await runStorageCron({ origin: "", secret: SECRET, fetchImpl })).ok).toBe(false);
    expect((await runStorageCron({ origin: "https://slydthru.com", secret: "short", fetchImpl })).ok).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test("only calls https sites (no secret over plain http)", async () => {
    const fetchImpl = ok({});
    expect((await runStorageCron({ origin: "http://slydthru.com", secret: SECRET, fetchImpl })).ok).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test("a refusal or network error is a failure, and the message never holds the secret", async () => {
    const refused = await runStorageCron({ origin: "https://slydthru.com", secret: SECRET, fetchImpl: ok({ error: "x" }, 404) });
    expect(refused).toEqual({ ok: false, message: "Storage drain refused: HTTP 404." });
    const down = await runStorageCron({
      origin: "https://slydthru.com", secret: SECRET, fetchImpl: vi.fn(async () => { throw new Error(`boom ${SECRET}`); }),
    });
    expect(down.ok).toBe(false);
    expect(down.message).not.toContain(SECRET);
  });
});
