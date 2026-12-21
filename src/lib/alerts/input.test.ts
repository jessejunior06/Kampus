import { describe, expect, test } from "vitest";
import { alertErrorMessage, alertFromSearch, alertHref, isPaused, parseAlert } from "./input";

const CAMPUS = "3f1c2b9e-8d7a-4c6b-9e5f-1a2b3c4d5e6f";

describe("alertFromSearch", () => {
  test("an Explore search becomes keywords, category and campus", () => {
    expect(alertFromSearch({ q: "Colour  printing", category: "Printing", campus: CAMPUS }))
      .toEqual({ keywords: ["colour", "printing"], category: "Printing", campusId: CAMPUS });
    expect(alertFromSearch({ q: "", category: "Food", campus: null })).toEqual({ keywords: [], category: "Food", campusId: null });
  });
  test("nothing to alert on without words or a category, or with more than 3 words", () => {
    expect(alertFromSearch({ q: "", category: null, campus: CAMPUS })).toBeNull();
    expect(alertFromSearch({ q: "a very long search here", category: null, campus: null })).toBeNull();
  });
});

describe("parseAlert", () => {
  test("accepts a clean body", () => {
    expect(parseAlert({ keywords: ["lamp"], category: null, campusId: null }))
      .toEqual({ ok: true, alert: { keywords: ["lamp"], category: null, campusId: null } });
  });
  test("refuses bad shapes", () => {
    for (const bad of [null, { keywords: "lamp" }, { keywords: [1] }, { keywords: [], category: "Weapons" },
      { keywords: [], category: null, campusId: "nope" }, { keywords: ["a", "b", "c", "d"] }]) {
      expect(parseAlert(bad).ok).toBe(false);
    }
  });
});

describe("alertHref", () => {
  test("opens the same search on Explore", () => {
    expect(alertHref({ keywords: ["colour", "printing"], category: "Printing", campusId: CAMPUS }))
      .toBe(`/explore?q=colour+printing&category=Printing&campus=${CAMPUS}`);
    expect(alertHref({ keywords: [], category: "Food", campusId: null })).toBe("/explore?category=Food");
  });
});

describe("isPaused", () => {
  test("after 60 days without reading notifications", () => {
    const now = new Date("2026-12-21T12:00:00Z");
    expect(isPaused("2026-10-21T12:00:00Z", now)).toBe(true);
    expect(isPaused("2026-10-23T12:00:00Z", now)).toBe(false);
  });
});

describe("alertErrorMessage", () => {
  test("plain words for database errors", () => {
    expect(alertErrorMessage("you can have 5 alerts")).toBe("You can have 5 alerts. Delete one in Profile → Alerts first.");
    expect(alertErrorMessage("you already have this alert")).toBe("You already have an alert for this search.");
    expect(alertErrorMessage("each keyword is 2 to 30 letters or numbers")).toBe("Alerts use words of 2 to 30 letters or numbers.");
    expect(alertErrorMessage("boom")).toBeNull();
  });
});
