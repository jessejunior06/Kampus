// People search on /explore (CLAUDE.md §9 /explore, Posts | People, 2026-12-17). Pure helpers.

export type ExploreTab = "posts" | "people";

/** Max people shown for one search; more letters narrow it down. */
export const PEOPLE_LIMIT = 30;

/** People when the People tab is open, or the search starts with @. */
export function isPeopleSearch(params: URLSearchParams): boolean {
  if (params.get("tab") === "people") return true;
  return (params.get("q") ?? "").trim().startsWith("@");
}

/** A link to the other tab with the same search text (posts drop a leading @). */
export function exploreTabHref(tab: ExploreTab, q: string): string {
  const text = tab === "posts" ? q.replace(/^@/, "").trim() : q.trim();
  const params = new URLSearchParams();
  if (tab === "people") params.set("tab", "people");
  if (text) params.set("q", text);
  const qs = params.toString();
  return qs ? `/explore?${qs}` : "/explore";
}

/** §8 voice: specific, brief, no cheer. */
export function peopleEmptyMessage(q: string): string {
  if (q.replace(/^@/, "").trim() === "") return "Search by username or name. Start with @ for usernames.";
  return `No one found for “${q}”. Check the spelling, or try their name.`;
}
