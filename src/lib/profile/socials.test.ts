import { describe, expect, test } from "vitest";
import { isSocialUrl, normalizeSocial, socialInputSchema, socialLabel } from "./socials";

describe("normalizeSocial", () => {
  test("empty input means remove the link", () => {
    expect(normalizeSocial("instagram", "   ")).toEqual({ ok: true, url: null });
  });

  test("turns a username into the platform's profile link", () => {
    expect(normalizeSocial("instagram", "@ama.sells")).toEqual({ ok: true, url: "https://instagram.com/ama.sells" });
    expect(normalizeSocial("tiktok", "kofi_k")).toEqual({ ok: true, url: "https://tiktok.com/@kofi_k" });
    expect(normalizeSocial("snapchat", "esi-b")).toEqual({ ok: true, url: "https://snapchat.com/add/esi-b" });
    expect(normalizeSocial("x", "@yaw")).toEqual({ ok: true, url: "https://x.com/yaw" });
  });

  test("keeps a valid link, upgrading http and lowercasing the host", () => {
    expect(normalizeSocial("instagram", "http://WWW.Instagram.com/Ama")).toEqual({ ok: true, url: "https://www.instagram.com/Ama" });
    expect(normalizeSocial("whatsapp", "https://wa.me/233201234567")).toEqual({ ok: true, url: "https://wa.me/233201234567" });
  });

  test("WhatsApp needs a wa.me link, not a bare number", () => {
    const result = normalizeSocial("whatsapp", "0201234567");
    expect(result.ok).toBe(false);
  });

  test("refuses links to another site, including lookalike hosts", () => {
    for (const url of [
      "https://instagram.com.evil.example/ama",
      "https://evil.example/instagram.com/ama",
      "https://instagram.com@evil.example/ama",
      "https://tiktok.com/@ama",
    ]) {
      expect(normalizeSocial("instagram", url).ok).toBe(false);
    }
  });

  test("refuses script links and usernames with spaces or symbols", () => {
    expect(normalizeSocial("x", "javascript:alert(1)").ok).toBe(false);
    expect(normalizeSocial("x", "yaw boateng").ok).toBe(false);
    expect(normalizeSocial("instagram", "<b>ama</b>").ok).toBe(false);
  });
});

describe("isSocialUrl", () => {
  test("needs https, the platform's host, no port and a path", () => {
    expect(isSocialUrl("x", "https://twitter.com/yaw")).toBe(true);
    expect(isSocialUrl("x", "http://x.com/yaw")).toBe(false);
    expect(isSocialUrl("x", "https://x.com:8443/yaw")).toBe(false);
    expect(isSocialUrl("x", "https://x.com/")).toBe(false);
    expect(isSocialUrl("x", `https://x.com/${"a".repeat(200)}`)).toBe(false);
  });
});

describe("socialLabel", () => {
  test("shows the handle part of the link", () => {
    expect(socialLabel("https://instagram.com/ama.sells")).toBe("ama.sells");
    expect(socialLabel("https://snapchat.com/add/esi-b")).toBe("esi-b");
    expect(socialLabel("https://tiktok.com/@kofi_k")).toBe("@kofi_k");
  });
});

describe("socialInputSchema", () => {
  test("accepts known platforms and visibilities only", () => {
    expect(socialInputSchema.safeParse({ platform: "x", url: "", visibility: "everyone" }).success).toBe(true);
    expect(socialInputSchema.safeParse({ platform: "facebook", url: "", visibility: "everyone" }).success).toBe(false);
    expect(socialInputSchema.safeParse({ platform: "x", url: "", visibility: "friends" }).success).toBe(false);
  });
});
