import { saleLabel, type SaleState } from "@/lib/posts/sale";
import type { PostKind } from "@/lib/posts/input";
import { Chip } from "./Chip";

/** "Sold" / "Reserved" (and the board's "Returned" / "Closed") from the website's rules. */
export function SaleChip({ state, kind }: { state?: SaleState; kind?: PostKind }) {
  const label = state ? saleLabel(state, kind) : null;
  return label ? <Chip label={label} /> : null;
}
