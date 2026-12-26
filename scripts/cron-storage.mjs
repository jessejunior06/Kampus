// Railway cron service (docs/deploy.md): every 15 minutes, asks the website to delete the
// files the §11 database jobs queued (POST /api/cron/storage), then exits.
// Needs APP_ORIGIN (e.g. https://slydthru.com) and CRON_SECRET, shared with the website.
// SECURITY: the secret is only ever sent over https and never printed.
import { pathToFileURL } from "node:url";

const MIN_SECRET_LENGTH = 32;

/**
 * @param {{ origin: string | undefined, secret: string | undefined, fetchImpl?: typeof fetch }} options
 * @returns {Promise<{ ok: boolean, message: string }>}
 */
export async function runStorageCron({ origin, secret, fetchImpl = fetch }) {
  if (!origin || !origin.startsWith("https://")) return { ok: false, message: "APP_ORIGIN must be the site's https address." };
  if (!secret || secret.length < MIN_SECRET_LENGTH) return { ok: false, message: "CRON_SECRET is missing or too short." };
  const url = `${origin.replace(/\/+$/, "")}/api/cron/storage`;
  try {
    const res = await fetchImpl(url, { method: "POST", headers: { authorization: `Bearer ${secret}` } });
    if (!res.ok) return { ok: false, message: `Storage drain refused: HTTP ${res.status}.` };
    const body = await res.json();
    return { ok: true, message: `Storage drain: ${body.removed ?? 0} removed, ${body.failed ?? 0} failed.` };
  } catch {
    return { ok: false, message: "Storage drain failed: couldn't reach the site." };
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const result = await runStorageCron({ origin: process.env.APP_ORIGIN, secret: process.env.CRON_SECRET });
  console[result.ok ? "log" : "error"](result.message);
  process.exit(result.ok ? 0 : 1);
}
