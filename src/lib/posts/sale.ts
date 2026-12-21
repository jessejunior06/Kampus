// Sold / Reserved (migration 24). The seller's own label, separate from moderation status.
import { isBoardKind, type PostKind } from "./input";

export const SALE_STATES = ["available", "reserved", "sold"] as const;
export type SaleState = (typeof SALE_STATES)[number];

export const isSaleState = (value: unknown): value is SaleState =>
  typeof value === "string" && (SALE_STATES as readonly string[]).includes(value);

/** Database values, read defensively: anything unexpected is "available". */
export const toSaleState = (value: unknown): SaleState => (isSaleState(value) ? value : "available");

/** The chip on cards and the post page. Nothing for available posts. A request that's sold is "Found". */
export function saleLabel(state: SaleState, kind: PostKind = "offer"): string | null {
  if (state === "sold") {
    if (kind === "wanted") return "Found";
    if (kind === "notice") return "Closed";
    return isBoardKind(kind) ? "Returned" : "Sold";
  }
  if (state === "reserved") return "Reserved";
  return null;
}

/** Shown to the seller after they change it. */
export function saleDoneMessage(state: SaleState, kind: PostKind = "offer"): string {
  if (isBoardKind(kind)) {
    if (state !== "sold") return "Open again. It shows on the board until 14 days after you posted it.";
    return kind === "notice"
      ? "Marked closed. It's off the board, and no one new can message you about it."
      : "Marked returned. It's off the board, and no one new can message you about it.";
  }
  if (kind === "wanted") {
    return state === "sold"
      ? "Marked found. It's off Looking for, and no one new can message you about it."
      : "Still looking. It shows on Looking for again.";
  }
  if (state === "sold") return "Marked sold. It's off Home and Explore, and buyers can't message you about it.";
  if (state === "reserved") return "Marked reserved. Buyers still see it, with a Reserved label.";
  return "Back on sale. It shows on Home and Explore again.";
}

/** The author's choices, in order. Requests are only open or found. */
export function saleOptions(kind: PostKind = "offer"): { value: SaleState; label: string }[] {
  if (kind === "wanted") return [{ value: "available", label: "Still looking" }, { value: "sold", label: "Found" }];
  if (kind === "notice") return [{ value: "available", label: "Open" }, { value: "sold", label: "Closed" }];
  if (isBoardKind(kind)) return [{ value: "available", label: "Still open" }, { value: "sold", label: "Returned" }];
  return [
    { value: "available", label: "For sale" },
    { value: "reserved", label: "Reserved" },
    { value: "sold", label: "Sold" },
  ];
}
