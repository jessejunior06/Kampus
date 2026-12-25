// Saved-search alerts (migration 30): rules shared by Explore, the API and Profile → Alerts.
import { CATEGORIES, isUuid, type Category } from "@/lib/posts/input";

export const MAX_ALERTS = 5;
export const MAX_KEYWORDS = 3;
const PAUSE_MS = 60 * 24 * 60 * 60 * 1000;
const KEYWORD = /^[a-z0-9][a-z0-9.+#-]{1,29}$/;

export type AlertInput = { keywords: string[]; category: Category | null; campusId: string | null };

const isCategory = (v: unknown): v is Category => typeof v === "string" && (CATEGORIES as readonly string[]).includes(v);

/** What "Get alerts" saves for the current Explore search. Null when there's nothing to alert on. */
export function alertFromSearch(search: { q: string; category: Category | null; campus: string | null }): AlertInput | null {
  const keywords = search.q.toLowerCase().split(/\s+/).filter(Boolean);
  if (keywords.length > MAX_KEYWORDS || !keywords.every((k) => KEYWORD.test(k))) return null;
  if (keywords.length === 0 && !search.category) return null;
  return { keywords, category: search.category, campusId: search.campus };
}

export type ParsedAlert = { ok: true; alert: AlertInput } | { ok: false; error: string };

export function parseAlert(payload: unknown): ParsedAlert {
  if (typeof payload !== "object" || payload === null) return { ok: false, error: "Invalid request." };
  const { keywords, category, campusId } = payload as Record<string, unknown>;
  if (!Array.isArray(keywords) || keywords.length > MAX_KEYWORDS || !keywords.every((k) => typeof k === "string")) {
    return { ok: false, error: `Alerts use up to ${MAX_KEYWORDS} words.` };
  }
  if (category !== null && category !== undefined && !isCategory(category)) return { ok: false, error: "Invalid request." };
  if (campusId !== null && campusId !== undefined && !isUuid(campusId)) return { ok: false, error: "Invalid request." };
  return { ok: true, alert: { keywords: keywords as string[], category: category ?? null, campusId: (campusId as string | null) ?? null } };
}

/** The Explore search an alert stands for. */
export function alertHref(alert: AlertInput): string {
  const params = new URLSearchParams();
  if (alert.keywords.length) params.set("q", alert.keywords.join(" "));
  if (alert.category) params.set("category", alert.category);
  if (alert.campusId) params.set("campus", alert.campusId);
  return `/explore?${params.toString()}`;
}

/** Alerts pause after 60 days without the person reading their notifications. */
export function isPaused(lastUsedAt: string, now: Date): boolean {
  return now.getTime() - new Date(lastUsedAt).getTime() > PAUSE_MS;
}

const ERRORS: [string, string][] = [
  ["you can have 5 alerts", `You can have ${MAX_ALERTS} alerts. Delete one in Profile → Alerts first.`],
  ["you already have this alert", "You already have an alert for this search."],
  ["each keyword is", "Alerts use words of 2 to 30 letters or numbers."],
  ["up to 3 keywords", `Alerts use up to ${MAX_KEYWORDS} words.`],
  ["pick a keyword or a category", "Search for something or pick a category first."],
  ["unknown campus", "That campus isn't on SlydThru."],
];

export function alertErrorMessage(dbMessage: string): string | null {
  return ERRORS.find(([key]) => dbMessage.includes(key))?.[1] ?? null;
}
