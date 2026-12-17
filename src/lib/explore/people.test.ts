import { describe, expect, test } from "vitest";
import { exploreTabHref, isPeopleSearch, peopleEmptyMessage } from "./people";

const params = (qs: string) => new URLSearchParams(qs);

describe("isPeopleSearch", () => {
  test("the People tab, or any search starting with @", () => {
    expect(isPeopleSearch(params("tab=people"))).toBe(true);
    expect(isPeopleSearch(params("q=%40ama"))).toBe(true);
    expect(isPeopleSearch(params("q=%20%40ama"))).toBe(true);
  });

  test("everything else is a post search", () => {
    expect(isPeopleSearch(params(""))).toBe(false);
    expect(isPeopleSearch(params("q=desk+lamp"))).toBe(false);
    expect(isPeopleSearch(params("tab=nonsense&q=ama"))).toBe(false);
  });
});

describe("exploreTabHref", () => {
  test("keeps the search text when switching tabs", () => {
    expect(exploreTabHref("people", "ama")).toBe("/explore?tab=people&q=ama");
    expect(exploreTabHref("posts", "ama")).toBe("/explore?q=ama");
  });

  test("drops the @ when going back to posts", () => {
    expect(exploreTabHref("posts", "@ama")).toBe("/explore?q=ama");
  });

  test("no search text, no q", () => {
    expect(exploreTabHref("people", "")).toBe("/explore?tab=people");
    expect(exploreTabHref("posts", "")).toBe("/explore");
  });
});

describe("peopleEmptyMessage", () => {
  test("says how to search before there's a query", () => {
    expect(peopleEmptyMessage("")).toBe("Search by username or name. Start with @ for usernames.");
    expect(peopleEmptyMessage("@")).toBe("Search by username or name. Start with @ for usernames.");
  });

  test("names the query when nobody matches", () => {
    expect(peopleEmptyMessage("@kofi")).toBe("No one found for “@kofi”. Check the spelling, or try their name.");
  });
});
