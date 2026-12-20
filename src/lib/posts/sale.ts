// Sold / Reserved (migration 24). The seller's own label, separate from moderation status.

export const SALE_STATES = ["available", "reserved", "sold"] as const;
export type SaleState = (typeof SALE_STATES)[number];

export const isSaleState = (value: unknown): value is SaleState =>
  typeof value === "string" && (SALE_STATES as readonly string[]).includes(value);

/** Database values, read defensively: anything unexpected is "available". */
export const toSaleState = (value: unknown): SaleState => (isSaleState(value) ? value : "available");

/** The chip on cards and the post page. Nothing for available posts. */
export function saleLabel(state: SaleState): string | null {
  if (state === "sold") return "Sold";
  if (state === "reserved") return "Reserved";
  return null;
}

/** Shown to the seller after they change it. */
export function saleDoneMessage(state: SaleState): string {
  if (state === "sold") return "Marked sold. It's off Home and Explore, and buyers can't message you about it.";
  if (state === "reserved") return "Marked reserved. Buyers still see it, with a Reserved label.";
  return "Back on sale. It shows on Home and Explore again.";
}

/** The seller's choices, in order. */
export const SALE_OPTIONS: { value: SaleState; label: string }[] = [
  { value: "available", label: "For sale" },
  { value: "reserved", label: "Reserved" },
  { value: "sold", label: "Sold" },
];
