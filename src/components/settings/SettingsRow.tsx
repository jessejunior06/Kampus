import type { ReactNode } from "react";

type Props = { title: string; children: ReactNode; id?: string };

/** One settings block: a small heading, then its controls. Border, not shadow (§8). */
export function SettingsBlock({ title, children, id }: Props) {
  return (
    <section id={id} className="scroll-mt-6 space-y-3 rounded border border-ink/10 p-4">
      <h2 className="text-[17px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** Error line under a control. */
export function ErrorLine({ error }: { error: string | null }) {
  if (!error) return null;
  return <p role="alert" className="text-sm text-ink">{error}</p>;
}
