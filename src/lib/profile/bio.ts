import { z } from "zod";

/** Short enough to read at a glance on a phone. Also a DB check (migration 16). */
export const BIO_MAX = 160;

/**
 * Same pattern as private.has_contact_link in the database (migration 7): wa.me, t.me, bit.ly,
 * any http(s) link, +233 numbers and 10-digit local numbers.
 */
export const CONTACT_LINK = /(wa\.me|t\.me|bit\.ly|https?:\/\/|\+\s*233|(^|[^0-9])0[0-9]{2}[\s-]?[0-9]{3}[\s-]?[0-9]{4}([^0-9]|$))/i;

const TOO_LONG = `Keep it to ${BIO_MAX} characters.`;
const NO_CONTACTS = "Bios can't include links or phone numbers. Add your socials below, where you choose who sees them.";

export type BioResult = { ok: true; bio: string | null } | { ok: false; error: string };

/** Tidies a bio and checks it. An empty bio clears it (null). */
export function normalizeBio(raw: string): BioResult {
  const bio = raw.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (bio === "") return { ok: true, bio: null };
  if ([...bio].length > BIO_MAX) return { ok: false, error: TOO_LONG };
  // SECURITY: no phone numbers or contact links in a public bio (§0 no phone collection);
  // socials have their own visibility controls.
  if (CONTACT_LINK.test(bio)) return { ok: false, error: NO_CONTACTS };
  return { ok: true, bio };
}

/** Request body for PUT /api/profile/bio. Loose cap here; normalizeBio applies the real one. */
export const bioInputSchema = z.object({ bio: z.string().max(1000) });
