// Pure rules for a half-written post kept on the phone (text only, never photos).

export type DraftValues = { title: string; price: string; category: string; campusId: string; body: string };

const FIELDS = ["title", "price", "category", "campusId", "body"] as const;

export function emptyDraft(campusId: string): DraftValues {
  return { title: "", price: "", category: "", campusId, body: "" };
}

/** Reads a stored draft. Missing fields become empty; a wrong type anywhere means no draft. */
export function parseDraft(raw: string | null): DraftValues | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
    const record = value as Record<string, unknown>;
    const draft = emptyDraft("");
    const out: Record<string, string> = { ...draft };
    for (const key of FIELDS) {
      const v = record[key];
      if (v === undefined) continue;
      if (typeof v !== "string") return null;
      out[key] = v;
    }
    return out as DraftValues;
  } catch {
    return null;
  }
}

/** Nothing typed yet (the campus is filled in for you, so it doesn't count). */
export function isBlankDraft(d: DraftValues): boolean {
  return [d.title, d.price, d.category, d.body].every((v) => v.trim() === "");
}
