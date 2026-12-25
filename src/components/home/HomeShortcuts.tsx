import Link from "next/link";
import { Pin, Search } from "lucide-react";

const CHIP = "inline-flex h-9 items-center gap-1.5 rounded-sm border border-ink/10 px-3 text-sm hover:bg-ink/[0.04]";

/**
 * Home's small way in to "Looking for" (migration 27) and the noticeboard (migration 31),
 * decided by the user 2026-12-21: two chips, so the feed stays the main thing on Home.
 */
export function HomeShortcuts() {
  return (
    <nav aria-label="More on SlydThru" className="flex gap-2">
      <Link href="/wanted" className={CHIP}>
        <Search aria-hidden strokeWidth={1.8} className="h-4 w-4" />
        Looking for
      </Link>
      <Link href="/board" className={CHIP}>
        <Pin aria-hidden strokeWidth={1.8} className="h-4 w-4" />
        Noticeboard
      </Link>
    </nav>
  );
}
