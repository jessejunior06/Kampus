import { cn } from "@/lib/cn";

const SIZES = {
  sm: "px-2 py-0.5 text-xs gap-1.5",
  md: "px-3 py-1 text-sm gap-2",
  lg: "px-4 py-1.5 text-base gap-2",
} as const;

/** The perforation-dot price chip (§8). */
export function PriceTag({ price, size = "md" }: { price: number; size?: keyof typeof SIZES }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-pill border border-accent/40 bg-accent/[0.06] font-mono text-ink",
        SIZES[size],
      )}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-accent" />
      GH₵ {price.toLocaleString()}
    </span>
  );
}
