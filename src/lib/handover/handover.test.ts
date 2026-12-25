import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { newHandoverSecret } from "./codes";
import {
  canReportIssue, confirmError, createError, formatCode, parseConfirmInput, receiptTime, timeLeft, TOKEN_PATTERN,
} from "./input";

describe("receipt times", () => {
  test("prints the confirmation time in Ghana time (UTC), mono-friendly", () => {
    expect(receiptTime("2026-12-11T14:05:09Z")).toBe("14:05, 11 Dec 2026");
  });

  test("issues can be reported for 24 hours after confirming (§9)", () => {
    const at = "2026-12-11T14:00:00Z";
    expect(canReportIssue(at, new Date("2026-12-12T13:59:00Z"))).toBe(true);
    expect(canReportIssue(at, new Date("2026-12-12T14:01:00Z"))).toBe(false);
  });

  test("countdown reads mm:ss and stops at zero", () => {
    const now = new Date("2026-12-11T14:00:00Z");
    expect(timeLeft("2026-12-11T14:14:05Z", now)).toBe("14:05");
    expect(timeLeft("2026-12-11T13:59:00Z", now)).toBeNull();
  });
});

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

describe("newHandoverSecret", () => {
  test("a 24-byte random token and a 6-digit code, both hashed (§10)", () => {
    const s = newHandoverSecret();
    expect(s.token).toMatch(TOKEN_PATTERN);
    expect(Buffer.from(s.token, "base64url")).toHaveLength(24);
    expect(s.code).toMatch(/^\d{6}$/);
    expect(s.tokenHash).toBe(sha256(s.token));
    // Matches confirm_handover_code(): sha256(token_hash || ':' || code)
    expect(s.codeHash).toBe(sha256(`${s.tokenHash}:${s.code}`));
  });

  test("never repeats a token", () => {
    const tokens = new Set(Array.from({ length: 200 }, () => newHandoverSecret().token));
    expect(tokens.size).toBe(200);
  });
});

describe("parseConfirmInput", () => {
  test("accepts a scanned token", () => {
    const token = "a".repeat(32);
    expect(parseConfirmInput({ token })).toEqual({ kind: "token", token });
  });

  test("accepts a typed code with spaces or a dash", () => {
    expect(parseConfirmInput({ code: "123 456" })).toEqual({ kind: "code", code: "123456" });
    expect(parseConfirmInput({ code: "123-456" })).toEqual({ kind: "code", code: "123456" });
  });

  test("rejects anything else", () => {
    expect(parseConfirmInput({ token: "https://example.com" })).toBeNull();
    expect(parseConfirmInput({ code: "12345" })).toBeNull();
    expect(parseConfirmInput({ code: "12345a" })).toBeNull();
    expect(parseConfirmInput(null)).toBeNull();
    expect(parseConfirmInput({})).toBeNull();
  });
});

describe("copy", () => {
  test("formats the code in two groups for reading aloud", () => {
    expect(formatCode("042913")).toBe("042 913");
  });

  test("explains every failed confirm without saying whose code it was", () => {
    expect(confirmError("not_found")).toMatch(/isn't a SlydThru code for one of your posts/);
    expect(confirmError("expired")).toMatch(/expired/);
    expect(confirmError("already")).toMatch(/already confirmed/);
    expect(confirmError("invalid")).toMatch(/didn't match/);
    expect(confirmError("too_many")).toMatch(/Too many/);
  });

  test("turns database refusals into plain reasons", () => {
    expect(createError("no accepted request")).toMatch(/accepted your message request/);
    expect(createError("own post")).toMatch(/your own post/);
    expect(createError("too many codes")).toMatch(/Too many/);
    expect(createError("something unexpected")).toBeNull();
  });
});
