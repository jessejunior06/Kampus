import Link from "next/link";
import { ScanLine, Search } from "lucide-react";

type Props = {
  defaultValue?: string;
  /** Other /explore filters to keep when searching, e.g. { category: "Tech" }. */
  keep?: Record<string, string | null>;
  placeholder?: string;
};

/** Search input with a dark Scan pill inside (§8). Submits to /explore?q=. */
export function SearchBar({ defaultValue, keep = {}, placeholder = "Search pieces, services, sellers" }: Props) {
  return (
    <form action="/explore" role="search" className="relative">
      {Object.entries(keep).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
      <Search aria-hidden strokeWidth={1.8} className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
      <input
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="h-11 w-full rounded-sm border border-ink/10 bg-paper pl-9 pr-24 text-[15px] placeholder:text-ink-soft focus:border-ink/40 focus:outline-none"
      />
      <Link
        href="/handover/scan"
        className="absolute right-1.5 top-1/2 inline-flex h-8 -translate-y-1/2 items-center gap-1.5 rounded-pill bg-ink px-3 text-sm text-paper"
      >
        <ScanLine aria-hidden strokeWidth={2.4} className="h-4 w-4" />
        Scan
      </Link>
    </form>
  );
}
