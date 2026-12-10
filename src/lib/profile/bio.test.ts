import { describe, expect, test } from "vitest";
import { BIO_MAX, normalizeBio } from "./bio";

describe("normalizeBio", () => {
  test("keeps a normal bio, trimmed", () => {
    expect(normalizeBio("  Level 300 CS. Thrift and braids on weekends.  "))
      .toEqual({ ok: true, bio: "Level 300 CS. Thrift and braids on weekends." });
  });

  test("an empty bio clears it", () => {
    expect(normalizeBio("   \n  ")).toEqual({ ok: true, bio: null });
  });

  test("keeps line breaks but squeezes long gaps to one blank line", () => {
    expect(normalizeBio("Line one\r\n\r\n\r\n\r\nLine two")).toEqual({ ok: true, bio: "Line one\n\nLine two" });
  });

  test(`refuses more than ${BIO_MAX} characters`, () => {
    expect(normalizeBio("a".repeat(BIO_MAX))).toEqual({ ok: true, bio: "a".repeat(BIO_MAX) });
    const result = normalizeBio("a".repeat(BIO_MAX + 1));
    expect(result.ok).toBe(false);
  });

  test("refuses links and phone numbers", () => {
    for (const bio of [
      "DM me wa.me/233201234567",
      "Join t.me/thriftgang",
      "Catalogue at bit.ly/abc",
      "See https://example.com",
      "Call +233 20 123 4567",
      "Call 020 123 4567",
      "Call 0201234567",
    ]) {
      const result = normalizeBio(bio);
      expect(result.ok, bio).toBe(false);
    }
  });

  test("allows ordinary numbers like prices, years and levels", () => {
    expect(normalizeBio("Level 300. Since 2024. Braids from GH₵ 150.").ok).toBe(true);
  });
});
