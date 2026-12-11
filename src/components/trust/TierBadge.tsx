/** Trust chip (§8). Tier 0 shows nothing. Never a checkmark. */
export function TierBadge({ tier, handovers = 0 }: { tier: 0 | 1 | 2; handovers?: number }) {
  if (tier === 0) return null;
  const text = tier === 2 ? `${handovers} ${handovers === 1 ? "handover" : "handovers"}` : "Student confirmed";
  return (
    <span className="inline-flex items-center rounded-sm border border-ink/15 px-2 py-0.5 text-xs text-ink-soft">
      {text}
    </span>
  );
}
