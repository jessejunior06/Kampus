import { describe, expect, test } from "vitest";
import { addLabel, connectionKind, connectionNote, removeQuestion, suggestionDetail } from "./connection";

describe("connectionKind", () => {
  test.each([
    [{ iAdded: false, theyAdded: false }, "none"],
    [{ iAdded: true, theyAdded: false }, "added"],
    [{ iAdded: false, theyAdded: true }, "added_you"],
    [{ iAdded: true, theyAdded: true }, "friends"],
  ] as const)("%j is %s", (c, kind) => {
    expect(connectionKind({ ...c, conversationId: null })).toBe(kind);
  });
});

describe("copy", () => {
  test("button labels", () => {
    expect(["none", "added", "added_you", "friends"].map((k) => addLabel(k as never)))
      .toEqual(["Add", "Added", "Add back", "Friends"]);
  });

  test("notes say what happens next, only when there's something to say", () => {
    expect(connectionNote("none", "Ama")).toBeNull();
    expect(connectionNote("friends", "Ama")).toBeNull();
    expect(connectionNote("added", "Ama")).toBe("When Ama adds you back, you can chat without a request.");
    expect(connectionNote("added_you", "Ama")).toBe("Ama added you. Add them back to chat without a request.");
  });

  test("removing says who is told", () => {
    expect(removeQuestion("friends", "Ama")).toBe("Remove Ama? Your chat stays. They aren't told.");
    expect(removeQuestion("added", "Ama")).toBe("Remove your add? Ama isn't told.");
  });
});

describe("suggestionDetail", () => {
  test("3 or more mutual friends say so", () => {
    expect(suggestionDetail(3, "KNUST")).toBe("3 mutual friends");
    expect(suggestionDetail(12, null)).toBe("12 mutual friends");
  });

  test("otherwise the campus", () => {
    expect(suggestionDetail(2, "KNUST")).toBe("KNUST");
    expect(suggestionDetail(0, null)).toBeNull();
  });
});
