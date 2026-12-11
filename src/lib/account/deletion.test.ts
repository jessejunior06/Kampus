import { describe, expect, test } from "vitest";
import { canRestore, GRACE_DAYS, isDeleteConfirmation, restoreDeadline } from "./deletion";

const DAY = 24 * 60 * 60 * 1000;

describe("isDeleteConfirmation", () => {
  test("only the word DELETE, in capitals, counts", () => {
    expect(isDeleteConfirmation("DELETE")).toBe(true);
    expect(isDeleteConfirmation("  DELETE ")).toBe(true);
    expect(isDeleteConfirmation("delete")).toBe(false);
    expect(isDeleteConfirmation("DELETE ME")).toBe(false);
    expect(isDeleteConfirmation(undefined)).toBe(false);
  });
});

describe("restoreDeadline", () => {
  test(`is ${GRACE_DAYS} days after the request`, () => {
    const at = new Date("2026-12-01T10:00:00Z");
    expect(restoreDeadline(at.toISOString()).toISOString()).toBe("2026-12-31T10:00:00.000Z");
  });
});

describe("canRestore", () => {
  const now = new Date("2026-12-20T00:00:00Z");
  const requested = (daysAgo: number) => new Date(now.getTime() - daysAgo * DAY).toISOString();

  test("a deleted account inside the grace period can come back", () => {
    expect(canRestore({ status: "deleted", deletion_requested_at: requested(3), status_before_deletion: "active" }, now))
      .toBe(true);
  });

  test("not after the grace period", () => {
    expect(canRestore({ status: "deleted", deletion_requested_at: requested(31), status_before_deletion: "active" }, now))
      .toBe(false);
  });

  test("not an account that isn't deleted, or one deleted some other way", () => {
    expect(canRestore({ status: "active", deletion_requested_at: null, status_before_deletion: null }, now)).toBe(false);
    expect(canRestore({ status: "deleted", deletion_requested_at: null, status_before_deletion: null }, now)).toBe(false);
  });
});
