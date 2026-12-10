import { z } from "zod";

// §9 /profile social links. The database repeats these rules as a check
// constraint (migration 15), so a link written straight through the Supabase
// client can't point anywhere else either.

export const PLATFORMS = ["whatsapp", "instagram", "snapchat", "tiktok", "x"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const VISIBILITIES = ["nobody", "request_accepted", "everyone"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const PLATFORM_LABEL: Record<Platform, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  snapchat: "Snapchat",
  tiktok: "TikTok",
  x: "X",
};

export const VISIBILITY_LABEL: Record<Visibility, string> = {
  nobody: "Nobody",
  request_accepted: "After request",
  everyone: "Everyone",
};

export const SOCIAL_URL_MAX = 200;

const withWww = (host: string) => [host, `www.${host}`];

// SECURITY: links only ever go to the platform's own site (no javascript:, no lookalike hosts)
const HOSTS: Record<Platform, readonly string[]> = {
  whatsapp: ["wa.me", "api.whatsapp.com"],
  instagram: withWww("instagram.com"),
  snapchat: withWww("snapchat.com"),
  tiktok: withWww("tiktok.com"),
  x: [...withWww("x.com"), ...withWww("twitter.com")],
};

/** Usernames typed without a link become the platform's profile URL. WhatsApp needs a wa.me link. */
const HANDLES: Partial<Record<Platform, { pattern: RegExp; url: (h: string) => string }>> = {
  instagram: { pattern: /^[A-Za-z0-9._]{1,30}$/, url: (h) => `https://instagram.com/${h}` },
  snapchat: { pattern: /^[A-Za-z0-9._-]{3,15}$/, url: (h) => `https://snapchat.com/add/${h}` },
  tiktok: { pattern: /^[A-Za-z0-9._]{2,24}$/, url: (h) => `https://tiktok.com/@${h}` },
  x: { pattern: /^[A-Za-z0-9_]{1,15}$/, url: (h) => `https://x.com/${h}` },
};

export type SocialResult = { ok: true; url: string | null } | { ok: false; error: string };

function invalid(platform: Platform): SocialResult {
  const error = platform === "whatsapp"
    ? "Use your wa.me link, like https://wa.me/233…"
    : `That doesn't look like a ${PLATFORM_LABEL[platform]} link or username.`;
  return { ok: false, error };
}

/** True when `url` is an https link to this platform's own site, with a path. */
export function isSocialUrl(platform: Platform, url: string): boolean {
  if (url.length > SOCIAL_URL_MAX || /\s/.test(url)) return false;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port) return false;
  if (!HOSTS[platform].includes(parsed.hostname)) return false;
  // The text itself must start with the host and a slash, as the database check reads it.
  return parsed.pathname.length > 1 && url.startsWith(`https://${parsed.hostname}/`);
}

/**
 * What the student typed → the link to store. Empty means "remove it".
 * Accepts a full link (http is upgraded) or, except WhatsApp, a username.
 */
export function normalizeSocial(platform: Platform, raw: string): SocialResult {
  const input = raw.trim();
  if (input === "") return { ok: true, url: null };

  if (/^https?:\/\//i.test(input)) {
    const url = input
      .replace(/^https?:\/\//i, "https://")
      .replace(/^https:\/\/([^/?#]+)/, (_, host: string) => `https://${host.toLowerCase()}`);
    return isSocialUrl(platform, url) ? { ok: true, url } : invalid(platform);
  }

  const handle = HANDLES[platform];
  const name = input.replace(/^@/, "");
  if (handle && handle.pattern.test(name)) return { ok: true, url: handle.url(name) };
  return invalid(platform);
}

/** Short text to show for a stored link: the part after the host. */
export function socialLabel(url: string): string {
  try {
    const { pathname } = new URL(url);
    const tail = decodeURIComponent(pathname).replace(/^\/(add\/)?/, "").replace(/\/$/, "");
    return tail || url;
  } catch {
    return url;
  }
}

/** PUT /api/profile/socials body. */
export const socialInputSchema = z.object({
  platform: z.enum(PLATFORMS),
  url: z.string().max(SOCIAL_URL_MAX + 20),
  visibility: z.enum(VISIBILITIES),
});
