import { describe, expect, test } from "vitest";
import { blockPrompt, parseReport, REPORT_GENERIC_ERROR, reportErrorMessage } from "./input";

const ID = "6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";

describe("parseReport", () => {
  test("accepts a known target, a uuid and a §5 reason", () => {
    expect(parseReport({ targetType: "post", targetId: ID, reason: "counterfeit" }))
      .toEqual({ ok: true, report: { targetType: "post", targetId: ID, reason: "counterfeit" } });
  });

  test.each([
    { targetType: "story", targetId: ID, reason: "spam" },
    { targetType: "post", targetId: "1 or 1=1", reason: "spam" },
    { targetType: "post", targetId: ID, reason: "dislike" },
    null,
    "post",
  ])("rejects %j", (payload) => {
    expect(parseReport(payload).ok).toBe(false);
  });
});

describe("reportErrorMessage", () => {
  test.each([
    ['duplicate key value violates unique constraint "reports_once_idx"', "You've already reported this."],
    ["report limit reached (10 per day)", "You've sent 10 reports today. Try again tomorrow."],
    ["report target not available", "This can't be reported. It may have been removed."],
    ["something else", REPORT_GENERIC_ERROR],
  ])("%s", (db, copy) => {
    expect(reportErrorMessage(db)).toBe(copy);
  });
});

test("blockPrompt uses §8 voice", () => {
  expect(blockPrompt("Nana")).toBe("Block Nana? You won't see each other's posts or messages.");
});
