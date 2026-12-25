import { REPORT_REASONS, type ReportReason, type ReportTarget } from "@/lib/safety/input";

/** Every moderation action; admin_moderate (migration 11) does the work. */
export const ADMIN_ACTIONS = ["hide", "restore", "warn", "mute", "suspend", "ban", "reinstate", "dismiss"] as const;
export type AdminAction = (typeof ADMIN_ACTIONS)[number];

export const ACTION_LABELS: Record<AdminAction, string> = {
  hide: "Hide",
  restore: "Restore",
  warn: "Warn",
  mute: "Mute 7 days",
  suspend: "Suspend",
  ban: "Ban",
  reinstate: "Reinstate",
  dismiss: "Dismiss",
};

const NOTES_MAX = 1000;
export const ADMIN_GENERIC_ERROR = "Couldn't save that. Check your connection and try again.";
const INVALID = "That action isn't valid.";

export function actionsFor(target: ReportTarget): AdminAction[] {
  return target === "user" ? ADMIN_ACTIONS.filter((a) => a !== "hide" && a !== "restore") : [...ADMIN_ACTIONS];
}

const isAction = (v: unknown): v is AdminAction => ADMIN_ACTIONS.includes(v as AdminAction);

export type ParsedAction = { ok: true; action: AdminAction; notes: string | null } | { ok: false; error: string };

/** Validates an admin's action. The admin id is never read from here. */
export function parseAdminAction(payload: unknown): ParsedAction {
  if (typeof payload !== "object" || payload === null) return { ok: false, error: INVALID };
  const { action, notes } = payload as Record<string, unknown>;
  if (!isAction(action)) return { ok: false, error: INVALID };
  if (notes !== undefined && notes !== null && typeof notes !== "string") return { ok: false, error: INVALID };
  const tidy = typeof notes === "string" ? notes.trim() : "";
  if (tidy.length > NOTES_MAX) return { ok: false, error: `Keep notes under ${NOTES_MAX} characters.` };
  if (action === "ban" && !tidy) return { ok: false, error: "Add a reason for the ban." };
  return { ok: true, action, notes: tidy || null };
}

export function adminErrorMessage(dbMessage: string): string {
  if (dbMessage.includes("yourself")) return "You can't do that to your own account.";
  if (dbMessage.includes("can't hide a user") || dbMessage.includes("can't restore a user")) {
    return "Users can't be hidden. Suspend or ban instead.";
  }
  if (dbMessage.includes("report not found")) return "That report doesn't exist.";
  if (dbMessage.includes("not an admin")) return "Only admins can do that.";
  if (dbMessage.includes("nobody to warn")) return "The person behind this is gone.";
  return ADMIN_GENERIC_ERROR;
}

/** The confirmation every admin action needs (§9). */
export function confirmPrompt(action: AdminAction, name: string | null): string {
  const who = name ?? "this person";
  switch (action) {
    case "hide": return `Hide this from everyone? ${name ?? "The author"} can still see it.`;
    case "restore": return "Put this back where everyone can see it?";
    case "warn": return `Warn ${who}? They'll get a notification with your notes.`;
    case "mute": return `Mute ${who} for 7 days? They can't send messages or requests.`;
    case "suspend": return `Suspend ${who}? They can sign in but can't do anything until reinstated.`;
    case "ban": return `Ban ${who}? They won't be able to use SlydThru.`;
    case "reinstate": return `Reinstate ${who}? Their account goes back to normal.`;
    case "dismiss": return "Close this report without action?";
  }
}

export const QUEUE_STATUSES = [
  { value: "open", label: "Open" },
  { value: "actioned", label: "Actioned" },
  { value: "dismissed", label: "Dismissed" },
  { value: "all", label: "All" },
] as const;
export type QueueStatus = (typeof QUEUE_STATUSES)[number]["value"];
export type QueueFilters = { status: QueueStatus; reason: ReportReason | null };

type Params = Record<string, string | string[] | undefined>;

export function parseQueueFilters(params: Params): QueueFilters {
  const status = QUEUE_STATUSES.find((s) => s.value === params.status)?.value ?? "open";
  const reason = REPORT_REASONS.find((r) => r.value === params.reason)?.value ?? null;
  return { status, reason };
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "5m", "3h", "2d": how long a report has waited. */
export function ageLabel(createdAt: string, now: Date = new Date()): string {
  const ms = Math.max(0, now.getTime() - new Date(createdAt).getTime());
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)}m`;
  if (ms < DAY) return `${Math.floor(ms / HOUR)}h`;
  return `${Math.floor(ms / DAY)}d`;
}

/** A 6-digit authenticator code, or null. */
export function parseTotpCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const code = input.replace(/\s+/g, "");
  return /^\d{6}$/.test(code) ? code : null;
}
