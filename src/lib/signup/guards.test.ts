import { describe, expect, test, vi } from "vitest";
import {
  APPEAL_PREFIX,
  DISPOSABLE_EMAIL_ERROR,
  TURNSTILE_ERROR,
  buildAppealReport,
  checkEmail,
  fingerprintOutcome,
  hashFingerprint,
  verifyTurnstile,
} from "./guards";

describe("checkEmail", () => {
  test("rejects a disposable domain with the spec's exact message", () => {
    expect(checkEmail("someone@mailinator.com")).toEqual({
      ok: false,
      error: DISPOSABLE_EMAIL_ERROR,
    });
    expect(DISPOSABLE_EMAIL_ERROR).toBe("Please use a permanent email address.");
  });

  test("is case-insensitive about the domain", () => {
    expect(checkEmail("Someone@MAILINATOR.COM").ok).toBe(false);
  });

  test("accepts a normal email and normalises it", () => {
    expect(checkEmail("  Ama@Gmail.com ")).toEqual({ ok: true, email: "ama@gmail.com" });
  });

  test("rejects a malformed address", () => {
    expect(checkEmail("not-an-email").ok).toBe(false);
  });
});

describe("verifyTurnstile", () => {
  test("returns true when Cloudflare says success", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true })),
    );
    await expect(verifyTurnstile("tok", "secret", fetchImpl)).resolves.toBe(true);
    const body = fetchImpl.mock.calls[0][1].body as FormData;
    expect(body.get("secret")).toBe("secret");
    expect(body.get("response")).toBe("tok");
  });

  test("returns false when Cloudflare says failure", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: false })),
    );
    await expect(verifyTurnstile("tok", "secret", fetchImpl)).resolves.toBe(false);
  });

  test("fails closed when the network call errors", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error("offline"));
    await expect(verifyTurnstile("tok", "secret", fetchImpl)).resolves.toBe(false);
  });

  test("returns false for an empty token without calling Cloudflare", async () => {
    const fetchImpl = vi.fn();
    await expect(verifyTurnstile("", "secret", fetchImpl)).resolves.toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test("uses the spec's exact error message", () => {
    expect(TURNSTILE_ERROR).toBe("Couldn't verify you're human. Try again.");
  });
});

describe("fingerprintOutcome", () => {
  test("ok and watch never suspend", () => {
    expect(fingerprintOutcome("u1", "ok")).toEqual({ suspend: false, report: null });
    expect(fingerprintOutcome("u1", "watch")).toEqual({ suspend: false, report: null });
  });

  test("flag suspends and files an urgent report, never a ban", () => {
    expect(fingerprintOutcome("u1", "flag")).toEqual({
      suspend: true,
      report: {
        reporter_id: null,
        target_type: "user",
        target_id: "u1",
        reason: "other",
        details: "Fingerprint used by 3+ accounts",
        priority: "urgent",
      },
    });
  });
});

describe("hashFingerprint", () => {
  test("is a stable sha256 hex and never the raw id", () => {
    const h = hashFingerprint("visitor-123");
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).toBe(hashFingerprint("visitor-123"));
    expect(h).not.toContain("visitor-123");
  });
});

describe("buildAppealReport", () => {
  test("prefixes details with [APPEAL] and targets the user", () => {
    expect(buildAppealReport("u1", "  I share a lab computer  ")).toEqual({
      ok: true,
      report: {
        reporter_id: "u1",
        target_type: "user",
        target_id: "u1",
        reason: "other",
        details: `${APPEAL_PREFIX} I share a lab computer`,
      },
    });
  });

  test("rejects empty and over-long appeals", () => {
    expect(buildAppealReport("u1", "   ").ok).toBe(false);
    expect(buildAppealReport("u1", "x".repeat(2001)).ok).toBe(false);
  });
});
