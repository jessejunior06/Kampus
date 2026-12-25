import type { Metadata } from "next";
import { ExploreFilters } from "@/components/explore/ExploreFilters";
import { ExploreResults } from "@/components/explore/ExploreResults";
import { ExploreTabs } from "@/components/explore/ExploreTabs";
import { PeopleResults } from "@/components/explore/PeopleResults";
import { TabBarDock } from "@/components/layout/TabBar";
import { SearchBar } from "@/components/ui/SearchBar";
import { requireActiveAccount } from "@/lib/auth/account";
import { loadCampuses, loadExplore, loadPeople } from "@/lib/explore/load";
import { isPeopleSearch } from "@/lib/explore/people";
import { parseExploreQuery } from "@/lib/explore/query";
import { GetAlertsButton } from "@/components/alerts/GetAlertsButton";
import { alertFromSearch } from "@/lib/alerts/input";
import { loadChatsBadge } from "@/lib/messages/load";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Explore · SlydThru" };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function toParams(raw: Record<string, string | string[] | undefined>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined) params.set(key, first);
  }
  return params;
}

/** §9 /explore — Posts | People. Posts: search, category chips, campus filter, results grid. */
export default async function ExplorePage({ searchParams }: Props) {
  const { user } = await requireActiveAccount();
  const params = toParams(await searchParams);
  // The page always starts at the first page; "Show more" fetches the rest.
  const query = { ...parseExploreQuery(params), offset: 0 };
  // SECURITY: user client only — RLS decides which posts and people this viewer may see (§6)
  const supabase = await createUserClient();
  if (isPeopleSearch(params)) return <PeopleSearch supabase={supabase} userId={user.id} q={query.q} />;

  const alert = alertFromSearch(query);
  const [initial, campuses, chatsBadge] = await Promise.all([
    loadExplore(supabase, user.id, query), loadCampuses(supabase), loadChatsBadge(supabase, user.id),
  ]);

  return (
    <div className="min-h-dvh pb-24">
      <main className="mx-auto max-w-md px-4 md:max-w-3xl">
        <div className="sticky top-0 z-10 space-y-3 bg-paper pb-3 pt-6">
          <h1 className="font-display text-[28px] font-extrabold tracking-tight">Explore</h1>
          <ExploreTabs tab="posts" q={query.q} />
          <SearchBar key={query.q} defaultValue={query.q} keep={{ category: query.category, campus: query.campus }} />
          <ExploreFilters query={query} campuses={campuses} />
        </div>
        {alert && <div className="pb-3"><GetAlertsButton key={JSON.stringify(alert)} alert={alert} /></div>}
        <ExploreResults key={JSON.stringify(query)} initial={initial} query={query} />
      </main>
      <TabBarDock active="explore" chatsBadge={chatsBadge} />
    </div>
  );
}

type PeopleProps = { supabase: Awaited<ReturnType<typeof createUserClient>>; userId: string; q: string };

/** The People tab: students found by @username or name (CLAUDE.md §5 "Additions — usernames"). */
async function PeopleSearch({ supabase, userId, q }: PeopleProps) {
  const [people, chatsBadge] = await Promise.all([loadPeople(supabase, q), loadChatsBadge(supabase, userId)]);
  return (
    <div className="min-h-dvh pb-24">
      <main className="mx-auto max-w-md px-4 md:max-w-3xl">
        <div className="sticky top-0 z-10 space-y-3 bg-paper pb-3 pt-6">
          <h1 className="font-display text-[28px] font-extrabold tracking-tight">Explore</h1>
          <ExploreTabs tab="people" q={q} />
          <SearchBar key={q} defaultValue={q} keep={{ tab: "people" }} placeholder="Search by @username or name" />
        </div>
        <PeopleResults people={people} q={q} />
      </main>
      <TabBarDock active="explore" chatsBadge={chatsBadge} />
    </div>
  );
}
