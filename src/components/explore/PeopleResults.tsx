import Link from "next/link";
import { Avatar } from "@/components/feed/PostCard";
import { TierBadge } from "@/components/trust/TierBadge";
import type { PersonResult } from "@/lib/explore/load";
import { PEOPLE_LIMIT, peopleEmptyMessage } from "@/lib/explore/people";

/** People search results on /explore: avatar, name, @username, campus, tier badge. */
export function PeopleResults({ people, q }: { people: PersonResult[]; q: string }) {
  if (people.length === 0) return <p className="py-10 text-center text-ink-soft">{peopleEmptyMessage(q)}</p>;
  return (
    <div className="space-y-3 pt-2">
      <ul className="divide-y divide-ink/10 rounded border border-ink/10">
        {people.map((p) => (
          <li key={p.id}>
            <Link href={`/profile/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-ink/[0.03]">
              <Avatar name={p.displayName} src={p.avatarUrl} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{p.displayName}</span>
                <span className="block truncate text-sm text-ink-soft">
                  {p.username ? `@${p.username}` : "No username yet"}
                  {p.campus && ` · ${p.campus}`}
                </span>
              </span>
              <TierBadge tier={p.confirmed ? 1 : 0} />
            </Link>
          </li>
        ))}
      </ul>
      {people.length === PEOPLE_LIMIT && (
        <p className="text-center text-sm text-ink-soft">Showing the first {PEOPLE_LIMIT}. Type more to narrow it down.</p>
      )}
    </div>
  );
}
