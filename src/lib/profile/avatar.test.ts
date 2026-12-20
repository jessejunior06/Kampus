import { describe, expect, test } from "vitest";
import { AVATAR_BUCKET, avatarUrl, MAX_AVATAR_BYTES } from "./avatar";

const BASE = "https://abc.supabase.co";

describe("avatarUrl", () => {
  test("builds the public URL in the avatars bucket", () => {
    expect(avatarUrl(BASE, "u1/p1/0.jpg")).toBe(`${BASE}/storage/v1/object/public/${AVATAR_BUCKET}/u1/p1/0.jpg`);
  });

  test("encodes each part of the path", () => {
    expect(avatarUrl(BASE, "u 1/a#b.jpg")).toBe(`${BASE}/storage/v1/object/public/avatars/u%201/a%23b.jpg`);
  });

  test("no photo means no URL", () => {
    expect(avatarUrl(BASE, null)).toBeUndefined();
    expect(avatarUrl(BASE, undefined)).toBeUndefined();
    expect(avatarUrl(BASE, "")).toBeUndefined();
  });

  test("refuses paths that try to leave the bucket", () => {
    expect(avatarUrl(BASE, "../post-media/x.jpg")).toBeUndefined();
    expect(avatarUrl(BASE, "/abs.jpg")).toBeUndefined();
  });
});

test("photos are capped at 2 MB, like the bucket", () => {
  expect(MAX_AVATAR_BYTES).toBe(2 * 1024 * 1024);
});
