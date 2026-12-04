import { describe, expect, test } from "vitest";
import { INVALID_DOB_ERROR, UNDER_AGE_ERROR, checkAge } from "./age";

const on = (iso: string) => new Date(`${iso}T12:00:00Z`);

describe("checkAge", () => {
  test("accepts someone who turns 18 today", () => {
    expect(checkAge("2008-12-04", on("2026-12-04"))).toEqual({ ok: true });
  });

  test("rejects someone who turns 18 tomorrow", () => {
    expect(checkAge("2008-12-05", on("2026-12-04"))).toEqual({ ok: false, error: UNDER_AGE_ERROR });
  });

  test("accepts an older student", () => {
    expect(checkAge("2001-03-15", on("2026-12-04")).ok).toBe(true);
  });

  test("treats a 29 February birthday as reached on 1 March in other years", () => {
    expect(checkAge("2008-02-29", on("2026-02-28")).ok).toBe(false);
    expect(checkAge("2008-02-29", on("2026-03-01")).ok).toBe(true);
  });

  test("rejects malformed and impossible dates", () => {
    for (const bad of ["", "04/12/2000", "2000-13-01", "2007-02-30", "2000-1-1", "abcd-ef-gh"]) {
      expect(checkAge(bad, on("2026-12-04"))).toEqual({ ok: false, error: INVALID_DOB_ERROR });
    }
  });

  test("rejects a date in the future or more than 100 years ago", () => {
    expect(checkAge("2030-01-01", on("2026-12-04"))).toEqual({ ok: false, error: INVALID_DOB_ERROR });
    expect(checkAge("1920-01-01", on("2026-12-04"))).toEqual({ ok: false, error: INVALID_DOB_ERROR });
  });

  test("uses the spec's voice: no exclamation marks", () => {
    expect(UNDER_AGE_ERROR).not.toMatch(/!/);
    expect(INVALID_DOB_ERROR).not.toMatch(/!/);
  });
});
