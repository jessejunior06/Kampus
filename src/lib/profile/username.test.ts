import { describe, expect, test } from "vitest";
import { checkUsername, nextUsernameChange, USERNAME_CHANGE_DAYS, USERNAME_TAKEN, USERNAME_TOO_SOON, usernameDbError } from "./username";

describe("checkUsername", () => {
  test("lowercases, trims and drops a leading @", () => {
    expect(checkUsername("  @Ama.K ")).toEqual({ ok: true, username: "ama.k" });
  });

  test("accepts letters, digits, dot and underscore, 3 to 20 characters", () => {
    for (const ok of ["ama", "kofi_1", "esi.m", "a".repeat(20), "x2y"]) {
      expect(checkUsername(ok)).toEqual({ ok: true, username: ok });
    }
  });

  test("refuses the wrong length", () => {
    expect(checkUsername("ab")).toMatchObject({ ok: false, error: expect.stringMatching(/3 to 20/) });
    expect(checkUsername("a".repeat(21))).toMatchObject({ ok: false, error: expect.stringMatching(/3 to 20/) });
  });

  test("refuses other characters and bad dots or underscores", () => {
    for (const bad of ["ama k", "ama-k", "amá", "ama!"]) {
      expect(checkUsername(bad)).toMatchObject({ ok: false, error: expect.stringMatching(/letters, numbers/) });
    }
    for (const bad of [".ama", "ama.", "_ama", "ama_", "am..a"]) {
      expect(checkUsername(bad)).toMatchObject({ ok: false, error: expect.stringMatching(/start and end/) });
    }
  });

  test("refuses phone numbers and contact links", () => {
    for (const bad of ["0201234567", "ama233201234567", "wa.me", "t.me"]) {
      expect(checkUsername(bad)).toMatchObject({ ok: false, error: expect.stringMatching(/phone numbers or links/) });
    }
  });

  test("refuses reserved names", () => {
    for (const bad of ["admin", "Kampus", "SlydThru", "slydethru", "@slidethru", "@support", "settings"]) {
      expect(checkUsername(bad)).toMatchObject({ ok: false, error: "That username isn't available." });
    }
  });
});

describe("nextUsernameChange", () => {
  const now = new Date("2026-12-17T12:00:00Z");

  test("anyone without a username, or never changed, can change now", () => {
    expect(nextUsernameChange(null, now)).toBeNull();
  });

  test(`is ${USERNAME_CHANGE_DAYS} days after the last change`, () => {
    expect(nextUsernameChange("2026-12-10T12:00:00Z", now)?.toISOString()).toBe("2027-01-09T12:00:00.000Z");
  });

  test("is null once the wait is over", () => {
    expect(nextUsernameChange("2026-11-01T12:00:00Z", now)).toBeNull();
  });
});

describe("usernameDbError", () => {
  test("explains the database's username refusals", () => {
    expect(usernameDbError({ code: "23505", message: 'duplicate key value violates unique constraint "profiles_username_idx"' }))
      .toBe(USERNAME_TAKEN);
    expect(usernameDbError({ code: "P0001", message: "username can be changed once every 30 days" })).toBe(USERNAME_TOO_SOON);
    expect(usernameDbError({ code: "23514", message: 'violates check constraint "profiles_username_ok"' }))
      .toBe("That username isn't available.");
  });

  test("leaves other errors alone", () => {
    expect(usernameDbError({ code: "23505", message: 'violates unique constraint "profiles_campus_name_idx"' })).toBeNull();
    expect(usernameDbError({ code: "42501", message: "permission denied" })).toBeNull();
  });
});
