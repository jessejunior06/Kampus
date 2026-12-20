import type { PostKind } from "@/lib/posts/input";
import { saleLabel, type SaleState } from "@/lib/posts/sale";

/** "Sold" (dark stamp) or "Reserved" (outline). Nothing for posts still for sale. */
export function SaleChip({ state, kind = "offer", className = "" }: { state: SaleState; kind?: PostKind; className?: string }) {
  const label = saleLabel(state, kind);
  if (!label) return null;
  const look = state === "sold" ? "bg-ink text-paper" : "border border-ink/20 bg-paper text-ink";
  return (
    <span className={`inline-flex items-center rounded-pill px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.1em] ${look} ${className}`}>
      {label}
    </span>
  );
}
