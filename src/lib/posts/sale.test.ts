import { describe, expect, test } from "vitest";
import { isSaleState, saleDoneMessage, saleLabel, saleOptions, toSaleState } from "./sale";

describe("sale state", () => {
  test("only the three states are valid", () => {
    expect(isSaleState("available")).toBe(true);
    expect(isSaleState("reserved")).toBe(true);
    expect(isSaleState("sold")).toBe(true);
    expect(isSaleState("gone")).toBe(false);
    expect(isSaleState(undefined)).toBe(false);
  });

  test("unknown values from the database read as available", () => {
    expect(toSaleState("sold")).toBe("sold");
    expect(toSaleState(null)).toBe("available");
    expect(toSaleState("weird")).toBe("available");
  });

  test("labels show only for reserved and sold", () => {
    expect(saleLabel("available")).toBeNull();
    expect(saleLabel("reserved")).toBe("Reserved");
    expect(saleLabel("sold")).toBe("Sold");
  });

  test("the seller is told what changes for buyers", () => {
    expect(saleDoneMessage("sold")).toBe("Marked sold. It's off Home and Explore, and buyers can't message you about it.");
    expect(saleDoneMessage("reserved")).toBe("Marked reserved. Buyers still see it, with a Reserved label.");
    expect(saleDoneMessage("available")).toBe("Back on sale. It shows on Home and Explore again.");
  });
});

describe("requests (migration 27)", () => {
  test("a found request says Found, with its own choices and messages", () => {
    expect(saleLabel("sold", "wanted")).toBe("Found");
    expect(saleOptions("wanted").map((o) => o.label)).toEqual(["Still looking", "Found"]);
    expect(saleOptions().map((o) => o.label)).toEqual(["For sale", "Reserved", "Sold"]);
    expect(saleDoneMessage("sold", "wanted")).toBe("Marked found. It's off Looking for, and no one new can message you about it.");
    expect(saleDoneMessage("available", "wanted")).toBe("Still looking. It shows on Looking for again.");
  });
});
