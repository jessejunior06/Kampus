import { ScanLine, Search } from "lucide-react";

/** Search input with a dark Scan pill inside (§8). Submits to /explore?q=. */
export function SearchBar({ defaultValue }: { defaultValue?: string }) {
  return (
    <form action="/explore" role="search" className="relative">
      <Search aria-hidden strokeWidth={1.8} className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
      <input
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder="Search pieces, services, sellers"
        className="h-11 w-full rounded-sm border border-ink/10 bg-paper pl-9 pr-24 text-[15px] placeholder:text-ink-soft focus:border-ink/40 focus:outline-none"
      />
      <a
        href="/handover/scan"
        className="absolute right-1.5 top-1/2 inline-flex h-8 -translate-y-1/2 items-center gap-1.5 rounded-pill bg-ink px-3 text-sm text-paper"
      >
        <ScanLine aria-hidden strokeWidth={2.4} className="h-4 w-4" />
        Scan
      </a>
    </form>
  );
}
