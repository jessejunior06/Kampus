import type { ReactNode } from "react";

/** Text inputs and selects: 8px radius, border not shadow (§8). */
export const INPUT_CLASS =
  "h-11 w-full rounded-sm border border-ink/10 bg-paper px-3 text-[15px] outline-none focus:border-ink/40";

type Props = { label: string; hint?: string; children: ReactNode };

/** A labelled form control with an optional hint underneath. */
export function Field({ label, hint, children }: Props) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-[13px] text-ink-soft">{hint}</span>}
    </label>
  );
}
