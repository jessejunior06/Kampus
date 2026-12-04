import { describe, expect, test, vi } from "vitest";
import { moderateImage, readVerdict } from "./moderation";

const nudity = (scores: Partial<Record<"sexual_activity" | "sexual_display" | "erotica", number>>) => ({
  status: "success",
  nudity: { sexual_activity: 0.01, sexual_display: 0.01, erotica: 0.01, suggestive: 0.2, none: 0.9, ...scores },
});

describe("readVerdict", () => {
  test("passes an everyday photo", () => {
    expect(readVerdict(nudity({}))).toBe("ok");
  });

  test("blocks explicit nudity in any of the three classes", () => {
    expect(readVerdict(nudity({ sexual_activity: 0.9 }))).toBe("blocked");
    expect(readVerdict(nudity({ sexual_display: 0.6 }))).toBe("blocked");
    expect(readVerdict(nudity({ erotica: 0.5 }))).toBe("blocked");
  });

  test("fails closed on a failure status or a response it doesn't understand", () => {
    expect(readVerdict({ status: "failure", error: { message: "quota" } })).toBe("error");
    expect(readVerdict({ status: "success" })).toBe("error");
    expect(readVerdict({ status: "success", nudity: { sexual_activity: "high" } })).toBe("error");
    expect(readVerdict(null)).toBe("error");
  });
});

describe("moderateImage", () => {
  const creds = { apiUser: "u", apiSecret: "s" };
  const image = new Uint8Array([0xff, 0xd8, 0xff]);

  test("sends the image and nudity model to Sightengine", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify(nudity({}))));
    await expect(moderateImage(image, creds, fetchImpl)).resolves.toBe("ok");
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.sightengine.com/1.0/check.json");
    const body = init.body as FormData;
    expect(body.get("models")).toBe("nudity-2.1");
    expect(body.get("api_user")).toBe("u");
    expect(body.get("media")).toBeInstanceOf(Blob);
  });

  test("fails closed without credentials, and never calls out", async () => {
    const fetchImpl = vi.fn();
    await expect(moderateImage(image, null, fetchImpl)).resolves.toBe("error");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test("fails closed on network errors and non-2xx answers", async () => {
    await expect(moderateImage(image, creds, vi.fn().mockRejectedValue(new Error("offline")))).resolves.toBe("error");
    const busy = vi.fn().mockResolvedValue(new Response("busy", { status: 503 }));
    await expect(moderateImage(image, creds, busy)).resolves.toBe("error");
  });
});
