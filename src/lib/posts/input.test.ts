import { describe, expect, test } from "vitest";
import { CATEGORIES, checkImageCount, isPostKind, parsePostFields } from "./input";

const CAMPUS = "3f1c2b9e-8d7a-4c6b-9e5f-1a2b3c4d5e6f";
const valid = { title: "Engineering maths textbook", body: "3rd edition, no markings.", price: "120", category: "Thrift", campusId: CAMPUS };

describe("parsePostFields", () => {
  test("accepts a complete post and trims it", () => {
    expect(parsePostFields({ ...valid, title: "  Engineering maths textbook " })).toEqual({
      ok: true,
      data: { title: "Engineering maths textbook", body: "3rd edition, no markings.", priceGhs: 120, category: "Thrift", campusId: CAMPUS },
    });
  });

  test("price is optional (services can be 'ask me'), and takes pesewas", () => {
    expect(parsePostFields({ ...valid, price: "" })).toMatchObject({ ok: true, data: { priceGhs: null } });
    expect(parsePostFields({ ...valid, price: "1,250.50" })).toMatchObject({ ok: true, data: { priceGhs: 1250.5 } });
  });

  test("rejects bad prices", () => {
    for (const price of ["-5", "12.345", "abc", "1e5", "1000001"]) {
      expect(parsePostFields({ ...valid, price }).ok).toBe(false);
    }
  });

  test("enforces the 80-character title and 500-character body", () => {
    expect(parsePostFields({ ...valid, title: "x".repeat(81) })).toEqual({ ok: false, error: "Keep the title under 80 characters." });
    expect(parsePostFields({ ...valid, title: "  " })).toEqual({ ok: false, error: "Add a title." });
    expect(parsePostFields({ ...valid, body: "x".repeat(501) })).toEqual({ ok: false, error: "Keep the description under 500 characters." });
    expect(parsePostFields({ ...valid, body: "" })).toMatchObject({ ok: true, data: { body: null } });
  });

  test("only allows the listed categories and a campus id", () => {
    expect(CATEGORIES).toEqual(["Thrift", "Food", "Printing", "Hair", "Tech", "Services", "Other"]);
    expect(parsePostFields({ ...valid, category: "Dating" })).toEqual({ ok: false, error: "Pick a category." });
    expect(parsePostFields({ ...valid, campusId: "knust" })).toEqual({ ok: false, error: "Pick a campus." });
  });
});

describe("checkImageCount", () => {
  test("needs 1 to 4 photos", () => {
    expect(checkImageCount(0)).toBe("Add at least one photo.");
    expect(checkImageCount(1)).toBeNull();
    expect(checkImageCount(4)).toBeNull();
    expect(checkImageCount(5)).toBe("Up to 4 photos per post.");
  });
});

describe("checkImageCount for requests", () => {
  test("0 to 2 photos", () => {
    expect(checkImageCount(0, "wanted")).toBeNull();
    expect(checkImageCount(2, "wanted")).toBeNull();
    expect(checkImageCount(3, "wanted")).toBe("Up to 2 photos per request.");
  });
});

describe("isPostKind", () => {
  test("offer and wanted only", () => {
    expect(isPostKind("offer")).toBe(true);
    expect(isPostKind("wanted")).toBe(true);
    expect(isPostKind("swap")).toBe(false);
    expect(isPostKind(null)).toBe(false);
  });
});
