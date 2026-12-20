import { describe, expect, test } from "vitest";
import { budgetLabel, wantedEmptyMessage } from "./budget";

describe("budgetLabel", () => {
  test("shows the most they'd pay, or that they're open", () => {
    expect(budgetLabel(100)).toBe("Budget up to GH₵ 100");
    expect(budgetLabel(1250.5)).toBe("Budget up to GH₵ 1,250.5");
    expect(budgetLabel(null)).toBe("Budget open");
  });
});

describe("wantedEmptyMessage", () => {
  test("says where nothing was found", () => {
    expect(wantedEmptyMessage(false)).toBe("No one is looking for anything right now.");
    expect(wantedEmptyMessage(true)).toBe("No one on your campus is looking for anything right now.");
  });
});
