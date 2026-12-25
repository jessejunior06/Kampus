import { z } from "zod";
import { CONTACT_LINK } from "./bio";

/**
 * @usernames (CLAUDE.md §5 "Additions — usernames", migration 20). The database checks
 * the same rules (profiles_username_ok, the 30-day trigger); these give a clear message first.
 */
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const USERNAME_CHANGE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const RESERVED: ReadonlySet<string> = new Set([
  "admin", "administrator", "kampus", "slydthru", "slydethru", "slidethru", "support", "help",
  "moderator", "mod", "official",
  "security", "staff", "team", "system", "root", "null", "undefined", "me", "settings",
  "explore", "chats", "profile", "create", "verify", "handover", "login", "onboarding", "api",
]);

const ALLOWED = /^[a-z0-9._]+$/;
const EDGES = /^[a-z0-9](.*[a-z0-9])?$/;
const LONG_NUMBER = /[0-9]{9}/;

export const USERNAME_HINT = "3 to 20 letters, numbers, dots or underscores.";
export const USERNAME_TAKEN = "That username is taken. Try another.";
export const USERNAME_TOO_SOON = `You can change your username once every ${USERNAME_CHANGE_DAYS} days.`;

export type UsernameResult = { ok: true; username: string } | { ok: false; error: string };

/** Tidies a username (trim, drop a leading @, lowercase) and checks it. */
export function checkUsername(raw: string): UsernameResult {
  const username = raw.trim().replace(/^@/, "").toLowerCase();
  if (username.length < USERNAME_MIN || username.length > USERNAME_MAX) {
    return { ok: false, error: `Usernames are ${USERNAME_MIN} to ${USERNAME_MAX} characters.` };
  }
  if (!ALLOWED.test(username)) return { ok: false, error: "Use only letters, numbers, dots and underscores." };
  if (!EDGES.test(username) || username.includes("..")) {
    return { ok: false, error: "Usernames start and end with a letter or number, with no double dots." };
  }
  // SECURITY: no phone numbers (§0 no phone collection) or contact links (§10) hidden in a username
  if (LONG_NUMBER.test(username) || CONTACT_LINK.test(username)) {
    return { ok: false, error: "Usernames can't include phone numbers or links." };
  }
  // SECURITY: names that could pass for SlydThru staff or a page are reserved
  if (RESERVED.has(username)) return { ok: false, error: "That username isn't available." };
  return { ok: true, username };
}

/** When the username can next be changed, or null if it can be changed now. */
export function nextUsernameChange(changedAt: string | null, now: Date = new Date()): Date | null {
  if (!changedAt) return null;
  const next = new Date(new Date(changedAt).getTime() + USERNAME_CHANGE_DAYS * DAY_MS);
  return next > now ? next : null;
}

const UNIQUE_VIOLATION = "23505";
const CHECK_VIOLATION = "23514";

/** A friendly message for a database refusal of a username, or null if it's some other error. */
export function usernameDbError(error: { code?: string; message?: string }): string | null {
  if (error.code === UNIQUE_VIOLATION && (error.message ?? "").includes("username")) return USERNAME_TAKEN;
  if ((error.message ?? "").includes("once every 30 days")) return USERNAME_TOO_SOON;
  if (error.code === CHECK_VIOLATION && (error.message ?? "").includes("profiles_username_ok")) {
    return "That username isn't available.";
  }
  return null;
}

/** Request body for PUT /api/profile/username. Loose cap here; checkUsername applies the real one. */
export const usernameInputSchema = z.object({ username: z.string().max(64) });
