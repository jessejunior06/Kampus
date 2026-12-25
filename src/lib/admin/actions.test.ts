import { describe, expect, test } from "vitest";
import {
  actionsFor, adminErrorMessage, ageLabel, confirmPrompt, parseAdminAction, parseQueueFilters, parseTotpCode,
} from "./actions";

describe("actionsFor", () => {
  test("content can be hidden and restored", () => {
    expect(actionsFor("post")).toEqual(["hide", "restore", "warn", "mute", "suspend", "ban", "reinstate", "dismiss"]);
  });
  test("reviews can be hidden and restored too (migration 28)", () => {
    expect(actionsFor("review")).toContain("hide");
    expect(actionsFor("review")).toContain("restore");
  });
  test("a user report has no hide or restore", () => {
    expect(actionsFor("user")).not.toContain("hide");
    expect(actionsFor("user")).not.toContain("restore");
  });
});

describe("parseAdminAction", () => {
  test("accepts a known action and tidies the notes", () => {
    expect(parseAdminAction({ action: "hide", notes: "  Fake photos  " }))
      .toEqual({ ok: true, action: "hide", notes: "Fake photos" });
  });
  test("empty notes become null", () => {
    expect(parseAdminAction({ action: "dismiss", notes: "   " })).toEqual({ ok: true, action: "dismiss", notes: null });
  });
  test("rejects unknown actions and bad bodies", () => {
    expect(parseAdminAction({ action: "delete" }).ok).toBe(false);
    expect(parseAdminAction(null).ok).toBe(false);
    expect(parseAdminAction({ action: "hide", notes: 5 }).ok).toBe(false);
  });
  test("a ban needs a reason", () => {
    expect(parseAdminAction({ action: "ban", notes: "" })).toEqual({ ok: false, error: "Add a reason for the ban." });
  });
  test("notes are capped at 1000 characters", () => {
    expect(parseAdminAction({ action: "warn", notes: "x".repeat(1001) }).ok).toBe(false);
  });
});

describe("adminErrorMessage", () => {
  test("maps database errors to plain copy", () => {
    expect(adminErrorMessage("you can't ban yourself")).toBe("You can't do that to your own account.");
    expect(adminErrorMessage("can't hide a user")).toBe("Users can't be hidden. Suspend or ban instead.");
    expect(adminErrorMessage("report not found")).toBe("That report doesn't exist.");
    expect(adminErrorMessage("not an admin")).toBe("Only admins can do that.");
    expect(adminErrorMessage("connection reset")).toBe("Couldn't save that. Check your connection and try again.");
  });
});

describe("confirmPrompt", () => {
  test("names the person and says what happens", () => {
    expect(confirmPrompt("ban", "Nana")).toBe("Ban Nana? They won't be able to use SlydThru.");
    expect(confirmPrompt("hide", "Nana")).toBe("Hide this from everyone? Nana can still see it.");
    expect(confirmPrompt("dismiss", null)).toBe("Close this report without action?");
  });
});

describe("parseQueueFilters", () => {
  test("defaults to the open queue with no reason filter", () => {
    expect(parseQueueFilters({})).toEqual({ status: "open", reason: null });
  });
  test("keeps known values and drops unknown ones", () => {
    expect(parseQueueFilters({ status: "dismissed", reason: "spam" })).toEqual({ status: "dismissed", reason: "spam" });
    expect(parseQueueFilters({ status: "weird", reason: ["spam", "x"] })).toEqual({ status: "open", reason: null });
  });
});

describe("ageLabel", () => {
  const now = new Date("2026-12-08T12:00:00Z");
  test("minutes, hours, days", () => {
    expect(ageLabel("2026-12-08T11:55:00Z", now)).toBe("5m");
    expect(ageLabel("2026-12-08T09:00:00Z", now)).toBe("3h");
    expect(ageLabel("2026-12-05T12:00:00Z", now)).toBe("3d");
    expect(ageLabel("2026-12-08T12:00:30Z", now)).toBe("0m");
  });
});

describe("parseTotpCode", () => {
  test("accepts 6 digits, ignoring spaces", () => {
    expect(parseTotpCode("123 456")).toBe("123456");
    expect(parseTotpCode("12345")).toBeNull();
    expect(parseTotpCode("abcdef")).toBeNull();
    expect(parseTotpCode(123456)).toBeNull();
  });
});
