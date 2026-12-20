import Link from "next/link";
import type { PostCardData } from "@/components/feed/PostCard";
import { WantedCard } from "./WantedCard";

/** Home: the newest "Looking for" requests, then the way to see them all or ask. */
export function WantedStrip({ requests }: { requests: PostCardData[] }) {
  return (
    <section aria-labelledby="wanted-strip" className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="wanted-strip" className="font-display text-[22px] font-extrabold tracking-tight">Looking for</h2>
        <Link href="/wanted" className="text-sm text-indigo underline">See all</Link>
      </div>
      {requests.length > 0
        ? <ul className="space-y-2">{requests.map((p) => <li key={p.id}><WantedCard post={p} compact /></li>)}</ul>
        : <p className="text-sm text-ink-soft">No requests right now.</p>}
      <p className="text-sm text-ink-soft">
        Can&apos;t find something?{" "}
        <Link href="/wanted/new" className="text-indigo underline">Ask for it →</Link>
      </p>
    </section>
  );
}
