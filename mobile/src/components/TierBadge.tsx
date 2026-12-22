import { Chip } from "./Chip";

/** §8 TierBadge: never a checkmark. Tier 0 shows nothing. */
export function TierBadge({ tier, handovers }: { tier: 0 | 1 | 2; handovers: number }) {
  if (tier === 0) return null;
  if (tier === 2) return <Chip label={handovers === 1 ? "1 handover" : `${handovers} handovers`} />;
  return <Chip label="Seller confirmed" />;
}
