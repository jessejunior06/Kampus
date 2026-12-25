import Link from "next/link";
import type { ReactNode } from "react";

type Props = { title: string; sections: { heading: string; body: ReactNode }[] };

/** Plain-language legal text. Marked as a draft until it has been reviewed. */
export function LegalPage({ title, sections }: Props) {
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-5 pb-16 pt-10">
      <Link href="/" className="font-display text-[24px] font-extrabold tracking-tight">
        SlydThru<span className="text-accent">.</span>
      </Link>
      <div className="space-y-3">
        <h1 className="font-display text-[32px] font-extrabold tracking-tight">{title}</h1>
        <p className="inline-flex rounded-sm border border-ink/20 px-2 py-1 font-mono text-xs uppercase tracking-[0.1em]">
          Draft — not yet reviewed
        </p>
        <p className="text-sm text-ink-soft">
          This is a working draft in plain language. It will change before SlydThru opens to everyone.
        </p>
      </div>
      {sections.map((s) => (
        <section key={s.heading} className="space-y-2">
          <h2 className="text-[18px] font-semibold">{s.heading}</h2>
          <div className="space-y-2 leading-7 text-ink-soft">{s.body}</div>
        </section>
      ))}
    </main>
  );
}
