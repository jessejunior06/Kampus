import { describe, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { drainStorageQueue, isCronAuthorized } = await import("./storage");

const SECRET = "s".repeat(40);

describe("isCronAuthorized", () => {
  test("accepts the exact bearer secret", () => {
    expect(isCronAuthorized(`Bearer ${SECRET}`, SECRET)).toBe(true);
  });

  test.each([
    ["missing header", null, SECRET],
    ["wrong secret", `Bearer ${"x".repeat(40)}`, SECRET],
    ["no Bearer prefix", SECRET, SECRET],
    ["secret not configured", `Bearer ${SECRET}`, undefined],
    ["secret too short to trust", "Bearer short", "short"],
  ])("refuses: %s", (_name, header, secret) => {
    expect(isCronAuthorized(header, secret)).toBe(false);
  });
});

type Row = { id: number; bucket: string; path: string; attempts: number };

function fakeClient(rows: Row[], failBucket?: string) {
  const removed: Record<string, string[]> = {};
  const deleted: number[] = [];
  const updates: { id: number; attempts: number; last_error: string }[] = [];
  const client = {
    from: () => ({
      select: () => ({
        lt: () => ({ order: () => ({ limit: async () => ({ data: rows, error: null }) }) }),
      }),
      delete: () => ({ in: async (_col: string, ids: number[]) => { deleted.push(...ids); return { error: null }; } }),
      update: (patch: { attempts: number; last_error: string }) => ({
        eq: async (_col: string, id: number) => { updates.push({ id, ...patch }); return { error: null }; },
      }),
    }),
    storage: {
      from: (bucket: string) => ({
        remove: async (paths: string[]) => {
          if (bucket === failBucket) return { data: null, error: { message: "boom" } };
          removed[bucket] = paths;
          return { data: [], error: null };
        },
      }),
    },
  };
  return { client, removed, deleted, updates };
}

describe("drainStorageQueue", () => {
  test("removes files bucket by bucket and clears their queue rows", async () => {
    const f = fakeClient([
      { id: 1, bucket: "chat-media", path: "a.jpg", attempts: 0 },
      { id: 2, bucket: "verification-docs", path: "b.jpg", attempts: 0 },
      { id: 3, bucket: "chat-media", path: "c.jpg", attempts: 0 },
    ]);
    const result = await drainStorageQueue(f.client as never);
    expect(result).toEqual({ removed: 3, failed: 0 });
    expect(f.removed).toEqual({ "chat-media": ["a.jpg", "c.jpg"], "verification-docs": ["b.jpg"] });
    expect(f.deleted.sort()).toEqual([1, 2, 3]);
  });

  test("a failing bucket keeps its rows and counts the attempt", async () => {
    const f = fakeClient([
      { id: 1, bucket: "chat-media", path: "a.jpg", attempts: 2 },
      { id: 2, bucket: "verification-docs", path: "b.jpg", attempts: 0 },
    ], "chat-media");
    const result = await drainStorageQueue(f.client as never);
    expect(result).toEqual({ removed: 1, failed: 1 });
    expect(f.deleted).toEqual([2]);
    expect(f.updates).toEqual([{ id: 1, attempts: 3, last_error: "boom" }]);
  });
});
