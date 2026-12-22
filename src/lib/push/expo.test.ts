import { beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { sendExpoPush, EXPO_PUSH_URL } = await import("./expo");

const PAYLOAD = { title: "Ama", body: "New message", url: "/chats/x", tag: "chat-x" };
const row = (n: string) => ({ id: `id-${n}`, token: `ExponentPushToken[${n}]` });

function fakeAdmin(rows: ReturnType<typeof row>[]) {
  const deleted: string[] = [];
  const queried: string[][] = [];
  const admin = {
    from: () => ({
      select: () => ({ in: async (_c: string, ids: string[]) => { queried.push(ids); return { data: rows, error: null }; } }),
      delete: () => ({ in: async (_c: string, ids: string[]) => { deleted.push(...ids); return { error: null }; } }),
    }),
  };
  return { admin: admin as never, deleted, queried };
}

const okTickets = (n: number) => ({ data: Array.from({ length: n }, (_, i) => ({ status: "ok", id: `r${i}` })) });
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

let fetcher: ReturnType<typeof vi.fn<typeof fetch>>;
beforeEach(() => { fetcher = vi.fn<typeof fetch>(); });

describe("sendExpoPush", () => {
  test("does nothing for no users", async () => {
    const f = fakeAdmin([row("a")]);
    expect(await sendExpoPush(f.admin, [], PAYLOAD, { fetcher })).toEqual({ sent: 0, removed: 0 });
    expect(fetcher).not.toHaveBeenCalled();
  });

  test("sends who and where to Expo's fixed address, never more", async () => {
    const f = fakeAdmin([row("a"), row("b")]);
    fetcher.mockResolvedValue(reply(okTickets(2)));
    expect(await sendExpoPush(f.admin, ["u1"], PAYLOAD, { fetcher })).toEqual({ sent: 2, removed: 0 });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe(EXPO_PUSH_URL);
    expect(url).toBe("https://exp.host/--/api/v2/push/send");
    const messages = JSON.parse(String(init?.body));
    expect(messages).toHaveLength(2);
    expect(messages[0]).toEqual({
      to: "ExponentPushToken[a]", title: "Ama", body: "New message", data: { url: "/chats/x" },
      sound: "default", ttl: 86_400, collapseId: "chat-x", threadId: "chat-x",
    });
    expect((init?.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  test("sends the access token when one is set", async () => {
    const f = fakeAdmin([row("a")]);
    fetcher.mockResolvedValue(reply(okTickets(1)));
    await sendExpoPush(f.admin, ["u1"], PAYLOAD, { fetcher, accessToken: "tok" });
    expect((fetcher.mock.calls[0][1]?.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });

  test("forgets installs Expo says can no longer get pushes", async () => {
    const f = fakeAdmin([row("gone"), row("ok")]);
    fetcher.mockResolvedValue(reply({ data: [
      { status: "error", message: "not registered", details: { error: "DeviceNotRegistered" } },
      { status: "ok", id: "r1" },
    ] }));
    expect(await sendExpoPush(f.admin, ["u1"], PAYLOAD, { fetcher })).toEqual({ sent: 1, removed: 1 });
    expect(f.deleted).toEqual(["id-gone"]);
  });

  test("sends at most 100 messages a request", async () => {
    const rows = Array.from({ length: 150 }, (_, i) => row(`t${i}`));
    const f = fakeAdmin(rows);
    fetcher.mockImplementation(async (_u, init) => reply(okTickets(JSON.parse(String(init?.body)).length)));
    expect(await sendExpoPush(f.admin, ["u1"], PAYLOAD, { fetcher })).toEqual({ sent: 150, removed: 0 });
    expect(fetcher.mock.calls.map((c) => JSON.parse(String(c[1]?.body)).length)).toEqual([100, 50]);
  });

  test("a failed request sends nothing and removes nothing, without logging tokens", async () => {
    const f = fakeAdmin([row("a")]);
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    fetcher.mockResolvedValueOnce(reply({ errors: [{ code: "x" }] }, 500));
    expect(await sendExpoPush(f.admin, ["u1"], PAYLOAD, { fetcher })).toEqual({ sent: 0, removed: 0 });
    fetcher.mockRejectedValueOnce(new Error("offline"));
    expect(await sendExpoPush(f.admin, ["u1"], PAYLOAD, { fetcher })).toEqual({ sent: 0, removed: 0 });
    expect(JSON.stringify(log.mock.calls)).not.toContain("ExponentPushToken");
    expect(f.deleted).toEqual([]);
    log.mockRestore();
  });
});
