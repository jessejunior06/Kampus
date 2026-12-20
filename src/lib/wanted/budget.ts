// "Looking for" requests (migration 27): small display rules shared by the list, Home and the post page.

/** The budget line. Plain ink, not the orange PriceTag: nothing here is for sale. */
export function budgetLabel(price: number | null): string {
  return price === null ? "Budget open" : `Budget up to GH₵ ${price.toLocaleString("en-GH")}`;
}

export function wantedEmptyMessage(myCampusOnly: boolean): string {
  return myCampusOnly
    ? "No one on your campus is looking for anything right now."
    : "No one is looking for anything right now.";
}

/** Requests shown on the Looking for page; older ones drop off. */
export const WANTED_LIMIT = 50;
/** Requests previewed on Home. */
export const WANTED_PREVIEW = 3;
