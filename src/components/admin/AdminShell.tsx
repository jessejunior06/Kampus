import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Section = "reports" | "tier1" | "audit" | null;

const LINKS = [
  { key: "reports", href: "/admin/reports", label: "Reports" },
  { key: "tier1", href: "/admin/tier1", label: "Tier 1" },
  { key: "audit", href: "/admin/audit", label: "Audit log" },
] as const;

/** Frame for every /admin screen: wordmark, section links, a wide column. */
export function AdminShell({ active, children }: { active: Section; children: ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh max-w-4xl px-5 pb-16 pt-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-ink/10 pb-4">
        <Link href="/admin/reports" className="font-display text-[24px] font-extrabold tracking-tight">
          SlydThru<span className="text-accent">.</span> <span className="text-ink-soft">admin</span>
        </Link>
        {active && (
          <nav className="flex gap-1">
            {LINKS.map((l) => (
              <Link
                key={l.key}
                href={l.href}
                className={cn(
                  "rounded-pill px-4 py-1.5 text-sm font-medium",
                  l.key === active ? "bg-ink text-paper" : "text-ink hover:bg-ink/[0.06]",
                )}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        )}
      </header>
      <main className="pt-6">{children}</main>
    </div>
  );
}
