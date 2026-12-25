import type { Metadata } from "next";
import { BackLink } from "@/components/layout/BackLink";
import { AddPeopleList } from "@/components/people/AddPeopleList";
import { SearchBar } from "@/components/ui/SearchBar";
import { requireActiveAccount } from "@/lib/auth/account";
import { loadAddedYou, loadSuggestions } from "@/lib/people/load";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Add friends · SlydThru" };
export const dynamic = "force-dynamic";

/** Add friends (CLAUDE.md §5 Part 2): search, people who added you, people you may know. */
export default async function AddFriendsPage() {
  await requireActiveAccount();
  // SECURITY: user client only — added_me runs with RLS; suggest_people returns public fields only
  const supabase = await createUserClient();
  const [addedYou, suggestions] = await Promise.all([loadAddedYou(supabase), loadSuggestions(supabase)]);

  return (
    <main className="mx-auto flex max-w-md flex-col gap-5 px-4 pb-16 pt-4">
      <BackLink href="/chats" label="Back to chats" />
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">Add friends</h1>
      <SearchBar keep={{ tab: "people" }} placeholder="Search by @username or name" />
      <AddPeopleList title="Added you" actionLabel="Add back" people={addedYou} />
      <AddPeopleList title="People you may know" actionLabel="Add" people={suggestions} />
      {addedYou.length === 0 && suggestions.length === 0 && (
        <p className="text-ink-soft">No one to suggest yet. Search for friends by username above.</p>
      )}
    </main>
  );
}
