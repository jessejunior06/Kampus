import { describe, expect, test } from "vitest";
import { MAX_RECENT, addRecent, parseRecent } from "../mobile/src/lib/recent-list";
import { emptyDraft, isBlankDraft, parseDraft } from "../mobile/src/lib/draft-values";
import { REQUEST_STARTERS, applyStarter } from "../mobile/src/lib/starters";

describe("recent searches", () => {
  test("puts the newest search first", () => {
    expect(addRecent(["shoes"], "calculator")).toEqual(["calculator", "shoes"]);
  });

  test("moves a repeated search to the front instead of listing it twice, ignoring case", () => {
    expect(addRecent(["shoes", "Calculator"], "calculator")).toEqual(["calculator", "shoes"]);
  });

  test("keeps at most five", () => {
    const list = ["a", "b", "c", "d", "e"];
    expect(addRecent(list, "f")).toEqual(["f", "a", "b", "c", "d"]);
    expect(addRecent(list, "f")).toHaveLength(MAX_RECENT);
  });

  test("ignores blank searches and trims spaces", () => {
    expect(addRecent(["shoes"], "   ")).toEqual(["shoes"]);
    expect(addRecent([], "  rice cooker ")).toEqual(["rice cooker"]);
  });

  test("does not change the list it was given", () => {
    const list = ["shoes"];
    addRecent(list, "bag");
    expect(list).toEqual(["shoes"]);
  });

  test("reads only a list of strings from storage, at most five", () => {
    expect(parseRecent(null)).toEqual([]);
    expect(parseRecent("not json")).toEqual([]);
    expect(parseRecent('{"a":1}')).toEqual([]);
    expect(parseRecent('["a", 2, "b"]')).toEqual(["a", "b"]);
    expect(parseRecent(JSON.stringify(["1", "2", "3", "4", "5", "6"]))).toHaveLength(MAX_RECENT);
  });
});

describe("post drafts", () => {
  test("reads a saved draft back", () => {
    const draft = { title: "Desk lamp", price: "40", category: "Tech", campusId: "c1", body: "Works" };
    expect(parseDraft(JSON.stringify(draft))).toEqual(draft);
  });

  test("returns nothing for missing, broken or wrong-shaped drafts", () => {
    expect(parseDraft(null)).toBeNull();
    expect(parseDraft("{")).toBeNull();
    expect(parseDraft('{"title": 5}')).toBeNull();
  });

  test("fills fields a draft left out with empty text", () => {
    expect(parseDraft('{"title":"Lamp"}')).toEqual({ ...emptyDraft(""), title: "Lamp" });
  });

  test("a draft with nothing typed is blank, whatever the campus", () => {
    expect(isBlankDraft(emptyDraft("c1"))).toBe(true);
    expect(isBlankDraft({ ...emptyDraft("c1"), body: " " })).toBe(true);
    expect(isBlankDraft({ ...emptyDraft("c1"), price: "20" })).toBe(false);
  });
});

describe("request starters", () => {
  test("fills an empty note with the starter", () => {
    expect(applyStarter("", REQUEST_STARTERS[0], 200)).toBe(REQUEST_STARTERS[0]);
  });

  test("adds the starter after what's already typed", () => {
    expect(applyStarter("Hi.", "Can we meet on campus?", 200)).toBe("Hi. Can we meet on campus?");
  });

  test("never goes over the note limit", () => {
    expect(applyStarter("x".repeat(195), "Is this still available?", 200)).toHaveLength(200);
  });

  test("doesn't add a starter that's already there", () => {
    expect(applyStarter("Is this still available?", "Is this still available?", 200)).toBe("Is this still available?");
  });

  test("starters have no links, phone numbers or emoji (§8 voice, §10)", () => {
    for (const s of REQUEST_STARTERS) {
      expect(s).not.toMatch(/https?:|www\.|\d{6,}|\p{Extended_Pictographic}/u);
      expect(s).not.toMatch(/!/);
    }
  });
});
