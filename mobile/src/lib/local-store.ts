import { POST_KINDS, type PostKind } from "@/lib/posts/input";
import { type DraftValues, isBlankDraft, parseDraft } from "./draft-values";
import { addRecent, parseRecent } from "./recent-list";
import { secureStorage } from "./secure-storage";

// Small things kept on this phone only, never sent to SlydThru: recent searches, a
// half-written post, and whether the intro was seen. Searches and drafts are cleared
// at sign-out, so the next person on a shared phone doesn't see them.

const RECENT = "kampus.recent-searches";
const INTRO = "kampus.intro-seen";
const draftKey = (kind: PostKind) => `kampus.draft.${kind}`;

const quietly = <T>(p: Promise<T>, fallback: T) => p.catch(() => fallback);

export async function loadRecent(): Promise<string[]> {
  return parseRecent(await quietly(secureStorage.getItem(RECENT), null));
}

/** Saves a search and returns the new list. */
export async function rememberSearch(search: string): Promise<string[]> {
  const next = addRecent(await loadRecent(), search);
  await quietly(secureStorage.setItem(RECENT, JSON.stringify(next)), undefined);
  return next;
}

export async function clearRecent(): Promise<void> {
  await quietly(secureStorage.removeItem(RECENT), undefined);
}

export async function loadDraft(kind: PostKind): Promise<DraftValues | null> {
  return parseDraft(await quietly(secureStorage.getItem(draftKey(kind)), null));
}

/** Keeps the text of a post being written; an empty form removes the draft. */
export async function saveDraft(kind: PostKind, values: DraftValues): Promise<void> {
  const write = isBlankDraft(values)
    ? secureStorage.removeItem(draftKey(kind))
    : secureStorage.setItem(draftKey(kind), JSON.stringify(values));
  await quietly(write, undefined);
}

export async function clearDraft(kind: PostKind): Promise<void> {
  await quietly(secureStorage.removeItem(draftKey(kind)), undefined);
}

/** Sign-out: forget searches and drafts (the intro stays seen; it's about the phone). */
export async function clearPersonalData(): Promise<void> {
  await Promise.all([clearRecent(), ...POST_KINDS.map(clearDraft)]);
}

export async function introSeen(): Promise<boolean> {
  return (await quietly(secureStorage.getItem(INTRO), null)) === "1";
}

export async function markIntroSeen(): Promise<void> {
  await quietly(secureStorage.setItem(INTRO, "1"), undefined);
}
