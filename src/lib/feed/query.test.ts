import { describe, expect, test } from "vitest";
import { parseFeedQuery } from "./query";

const parse = (qs: string) => parseFeedQuery(new URLSearchParams(qs));

describe("parseFeedQuery", () => {
  test("defaults to fresh from the start", () => {
    expect(parse("")).toEqual({ mode: "fresh", offset: 0 });
  });

  test("reads mode and offset", () => {
    expect(parse("mode=popular&offset=40")).toEqual({ mode: "popular", offset: 40 });
    expect(parse("mode=near")).toEqual({ mode: "near", offset: 0 });
    expect(parse("mode=friends&offset=20")).toEqual({ mode: "friends", offset: 20 });
  });

  test.each(["mode=all", "offset=-1", "offset=abc", "offset=1.5", "offset=100001"])("rejects %s", (qs) => {
    expect(parse(qs)).toBeNull();
  });
});
