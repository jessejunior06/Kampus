import { describe, expect, test } from "vitest";
import { emptyMessage, exploreHref, parseExploreQuery } from "./query";

const CAMPUS = "6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";
const parse = (qs: string) => parseExploreQuery(new URLSearchParams(qs));

describe("parseExploreQuery", () => {
  test("empty means everything, first page", () => {
    expect(parse("")).toEqual({ q: "", category: null, campus: null, offset: 0 });
  });

  test("keeps a known category, a uuid campus and a numeric offset", () => {
    expect(parse(`q=lamp&category=Tech&campus=${CAMPUS}&offset=24`))
      .toEqual({ q: "lamp", category: "Tech", campus: CAMPUS, offset: 24 });
  });

  test("tidies the search text and caps it at 60 characters", () => {
    expect(parse("q=%20%20desk%20%20%20lamp%20").q).toBe("desk lamp");
    expect(parse(`q=${"a".repeat(80)}`).q).toHaveLength(60);
  });

  test("drops values it doesn't know instead of failing", () => {
    expect(parse("category=Weapons&campus=nope&offset=-5")).toEqual({ q: "", category: null, campus: null, offset: 0 });
    expect(parse("offset=999999999").offset).toBe(0);
  });
});

describe("emptyMessage", () => {
  const none = { q: "", category: null, campus: null, offset: 0 };
  test.each([
    [{ ...none, q: "desk lamp" }, "No results for “desk lamp”. Try fewer words, or clear the filters."],
    [{ ...none, category: "Printing" as const }, "No Printing posts yet."],
    [{ ...none, campus: CAMPUS }, "Nothing on this campus yet."],
    [none, "No posts yet. Be the first to post."],
  ])("%j", (query, copy) => {
    expect(emptyMessage(query)).toBe(copy);
  });
});

describe("exploreHref", () => {
  const base = { q: "desk lamp", category: "Tech" as const, campus: CAMPUS, offset: 48 };

  test("keeps the other filters and always goes back to the first page", () => {
    expect(exploreHref(base, { category: "Food" })).toBe(`/explore?q=desk+lamp&category=Food&campus=${CAMPUS}`);
  });

  test("null clears a filter; nothing set gives the bare page", () => {
    expect(exploreHref(base, { category: null })).toBe(`/explore?q=desk+lamp&campus=${CAMPUS}`);
    expect(exploreHref({ q: "", category: null, campus: null, offset: 0 }, {})).toBe("/explore");
  });
});
