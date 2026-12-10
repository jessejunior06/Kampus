import type { ReactNode } from "react";

/** Text inputs: 8px radius, border not shadow (§8). */
export const INPUT_CLASS =
  "h-11 w-full rounded-sm border border-ink/10 bg-paper px-3 text-[15px] outline-none focus:border-ink/40";

/** Dropdowns: same box, with room on the right for the chevron (drawn in globals.css). */
export const SELECT_CLASS = `${INPUT_CLASS} pr-9`;

/** Multi-line text: same border and radius; grows with its text up to a cap (globals.css). */
export const TEXTAREA_CLASS =
  "block w-full rounded-sm border border-ink/10 bg-paper px-3 py-2.5 text-[15px] leading-6 outline-none focus:border-ink/40 disabled:opacity-50";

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
