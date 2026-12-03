/** Display heading + dashed accent rule + optional sub line (§8). */
export function SectionHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="space-y-2">
      <h2 className="font-display text-[28px] font-extrabold tracking-tight">{title}</h2>
      <div className="flex items-center gap-3">
        <span className="h-0 flex-1 border-t border-dashed border-accent/50" />
        {sub && (
          <span className="text-xs uppercase tracking-[0.1em] text-ink-soft">{sub}</span>
        )}
        <span className="h-0 flex-1 border-t border-dashed border-accent/50" />
      </div>
    </div>
  );
}
