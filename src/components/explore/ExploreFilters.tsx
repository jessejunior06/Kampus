"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { exploreHref, type ExploreQuery } from "@/lib/explore/query";
import { CATEGORIES } from "@/lib/posts/input";

type Campus = { id: string; name: string };
const CHIP = "inline-flex h-9 shrink-0 items-center rounded-sm px-3 text-sm";

/** Category chips (active = accent, Â§9) and the campus filter chip. Tapping the active chip clears it. */
export function ExploreFilters({ query, campuses }: { query: ExploreQuery; campuses: Campus[] }) {
  const router = useRouter();
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      <label className={cn(CHIP, "relative gap-1 border",
        query.campus ? "border-ink bg-ink text-paper" : "border-ink/10")}>
        <span className="sr-only">Campus</span>
        <select
          value={query.campus ?? ""}
          onChange={(e) => router.push(exploreHref(query, { campus: e.target.value || null }))}
          className="bg-transparent bg-none pr-5 focus:outline-none"
        >
          <option value="">All campuses</option>
          {campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <ChevronDown aria-hidden strokeWidth={1.8} className="pointer-events-none absolute right-2 h-4 w-4" />
      </label>
      {CATEGORIES.map((c) => {
        const active = query.category === c;
        return (
          <Link key={c} href={exploreHref(query, { category: active ? null : c })} aria-current={active ? "true" : undefined}
            className={cn(CHIP, active ? "bg-accent text-paper" : "border border-ink/10 hover:bg-ink/[0.04]")}>
            {c}
          </Link>
        );
      })}
    </div>
  );
}
