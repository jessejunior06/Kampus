import { beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
const sendNotification = vi.fn();
class WebPushError extends Error {
  constructor(message: string, public statusCode: number) { super(message); }
}
vi.mock("web-push", () => ({ sendNotification, WebPushError }));

const { sendPush } = await import("./send");

const VAPID = { publicKey: "pub", privateKey: "priv", subject: "mailto:admin@example.com" };
const PAYLOAD = { title: "Ama", body: "New message", url: "/chats/x", tag: "chat-x" };
const sub = (n: string, endpoint = `https://fcm.googleapis.com/fcm/send/${n}`) =>
  ({ id: `id-${n}`, endpoint, p256dh: "p", auth: "a" });

function fakeAdmin(rows: ReturnType<typeof sub>[]) {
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

beforeEach(() => sendNotification.mockReset());

describe("sendPush", () => {
  test("does nothing when VAPID keys aren't configured", async () => {
    const f = fakeAdmin([sub("a")]);
    expect(await sendPush(f.admin, ["u1"], PAYLOAD, null)).toEqual({ sent: 0, removed: 0 });
    expect(f.queried).toEqual([]);
  });

  test("sends the payload to every device of the given users", async () => {
    const f = fakeAdmin([sub("a"), sub("b")]);
    sendNotification.mockResolvedValue({ statusCode: 201 });
    expect(await sendPush(f.admin, ["u1", "u2"], PAYLOAD, VAPID)).toEqual({ sent: 2, removed: 0 });
    expect(f.queried).toEqual([["u1", "u2"]]);
    const [target, body, options] = sendNotification.mock.calls[0];
    expect(target).toEqual({ endpoint: sub("a").endpoint, keys: { p256dh: "p", auth: "a" } });
    expect(JSON.parse(body)).toEqual(PAYLOAD);
    expect(options.vapidDetails).toEqual(VAPID);
  });

  test("forgets devices the push service says are gone", async () => {
    const f = fakeAdmin([sub("gone"), sub("ok"), sub("expired")]);
    sendNotification
      .mockRejectedValueOnce(new WebPushError("Gone", 410))
      .mockResolvedValueOnce({ statusCode: 201 })
      .mockRejectedValueOnce(new WebPushError("Not found", 404));
    expect(await sendPush(f.admin, ["u1"], PAYLOAD, VAPID)).toEqual({ sent: 1, removed: 2 });
    expect(f.deleted.sort()).toEqual(["id-expired", "id-gone"]);
  });

  test("keeps devices on a temporary failure", async () => {
    const f = fakeAdmin([sub("busy")]);
    sendNotification.mockRejectedValueOnce(new WebPushError("Too many", 429));
    expect(await sendPush(f.admin, ["u1"], PAYLOAD, VAPID)).toEqual({ sent: 0, removed: 0 });
    expect(f.deleted).toEqual([]);
  });

  test("never sends to an endpoint that isn't a push service", async () => {
    const f = fakeAdmin([sub("evil", "https://169.254.169.254/latest")]);
    expect(await sendPush(f.admin, ["u1"], PAYLOAD, VAPID)).toEqual({ sent: 0, removed: 1 });
    expect(sendNotification).not.toHaveBeenCalled();
    expect(f.deleted).toEqual(["id-evil"]);
  });

  test("no users, no query", async () => {
    const f = fakeAdmin([]);
    expect(await sendPush(f.admin, [], PAYLOAD, VAPID)).toEqual({ sent: 0, removed: 0 });
    expect(f.queried).toEqual([]);
  });
});
