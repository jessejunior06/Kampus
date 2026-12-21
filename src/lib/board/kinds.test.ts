import { describe, expect, test } from "vitest";
import { checkImageCount, isBoardKind, kindsCountedWith, toPostKind } from "@/lib/posts/input";
import { saleDoneMessage, saleLabel, saleOptions } from "@/lib/posts/sale";
import { backHref, boardEmptyMessage, boardKindLabel, closedMessage, editLabel, messageLabel, parseBoardFilter } from "./kinds";

describe("board kinds", () => {
  test("which kinds are on the board and how they're counted", () => {
    expect(isBoardKind("lost")).toBe(true);
    expect(isBoardKind("wanted")).toBe(false);
    expect(kindsCountedWith("found")).toEqual(["lost", "found", "notice"]);
    expect(kindsCountedWith("offer")).toEqual(["offer"]);
    expect(toPostKind("notice")).toBe("notice");
    expect(toPostKind("weird")).toBe("offer");
  });

  test("0 to 2 photos", () => {
    expect(checkImageCount(0, "lost")).toBeNull();
    expect(checkImageCount(3, "notice")).toBe("Up to 2 photos per notice.");
  });

  test("labels and buttons per kind", () => {
    expect(boardKindLabel("lost")).toBe("Lost");
    expect(messageLabel("offer")).toBe("Message seller");
    expect(messageLabel("wanted")).toBe("I have this");
    expect(messageLabel("lost")).toBe("I found this");
    expect(messageLabel("found")).toBe("This is mine");
    expect(messageLabel("notice")).toBe("Message");
    expect(backHref("found")).toBe("/board");
    expect(editLabel("notice")).toBe("Edit notice");
    expect(closedMessage("lost")).toBe("It's been returned.");
  });

  test("closing: Returned for lost and found, Closed for notices", () => {
    expect(saleOptions("lost")).toEqual([{ value: "available", label: "Still open" }, { value: "sold", label: "Returned" }]);
    expect(saleOptions("notice")).toEqual([{ value: "available", label: "Open" }, { value: "sold", label: "Closed" }]);
    expect(saleLabel("sold", "found")).toBe("Returned");
    expect(saleLabel("sold", "notice")).toBe("Closed");
    expect(saleDoneMessage("sold", "lost")).toBe("Marked returned. It's off the board, and no one new can message you about it.");
    expect(saleDoneMessage("available", "notice")).toBe("Open again. It shows on the board until 14 days after you posted it.");
  });

  test("the board filter and empty states", () => {
    expect(parseBoardFilter("lost")).toBe("lost");
    expect(parseBoardFilter("offer")).toBeNull();
    expect(parseBoardFilter(undefined)).toBeNull();
    expect(boardEmptyMessage(null, false)).toBe("Nothing on the board this fortnight. Lost something? Post it.");
    expect(boardEmptyMessage("found", true)).toBe("No found items at your campus in the last 14 days.");
  });
});
