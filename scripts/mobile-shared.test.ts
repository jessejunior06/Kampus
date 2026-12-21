import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, test } from "vitest";

// The Expo app may use the website's pure rules from src/lib through "@/lib/..."
// (mobile/metro.config.js). Those files, and everything they import, must stay free of
// server code, so no secret or server-only helper can end up inside the phone app.

const ROOT = resolve(__dirname, "..");
const MOBILE_SRC = join(ROOT, "mobile", "src");
const IMPORT = /(?:import|export)[^'"]*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;
const FORBIDDEN = [/^server-only$/, /^next(\/|$)/, /^@supabase\/ssr$/, /supabase\/admin/, /supabase\/server/, /^node:/, /^(fs|path|crypto)$/];
const SECRET = /SERVICE_ROLE|SIGHTENGINE_API_SECRET|VAPID_PRIVATE_KEY|UPSTASH_REDIS_REST_TOKEN|TURNSTILE_SECRET/;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(name) ? [p] : [];
  });
}

const specifiers = (file: string) =>
  [...readFileSync(file, "utf-8").matchAll(IMPORT)].map((m) => m[1] ?? m[2]);

function resolveShared(spec: string, from: string): string | null {
  const base = spec.startsWith("@/lib/") ? join(ROOT, "src", "lib", spec.slice(6))
    : spec.startsWith(".") ? resolve(dirname(from), spec) : null;
  if (!base) return null;
  for (const ext of ["", ".ts", ".tsx", "/index.ts"]) if (existsSync(base + ext) && statSync(base + ext).isFile()) return base + ext;
  throw new Error(`can't resolve ${spec} from ${from}`);
}

/** Every website file the app reaches through "@/lib/...", followed transitively. */
function sharedFiles(): string[] {
  const seen = new Set<string>();
  const queue = walk(MOBILE_SRC).flatMap((f) => specifiers(f).filter((s) => s.startsWith("@/lib/")).map((s) => resolveShared(s, f)!));
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    for (const spec of specifiers(file)) {
      if (spec.startsWith("@/") && !spec.startsWith("@/lib/")) throw new Error(`${file} imports ${spec}, outside src/lib`);
      const next = resolveShared(spec, file);
      if (next) queue.push(next);
    }
  }
  return [...seen];
}

describe("code shared with the mobile app", () => {
  const files = sharedFiles();
  test("the app uses at least one shared rule (so this test checks something)", () => {
    expect(files.length).toBeGreaterThan(0);
  });
  test.each(files.map((f) => [f.slice(ROOT.length + 1)]))("%s has no server imports or secrets", (rel) => {
    const file = join(ROOT, rel);
    const bad = specifiers(file).filter((s) => FORBIDDEN.some((re) => re.test(s)));
    expect(bad).toEqual([]);
    expect(SECRET.test(readFileSync(file, "utf-8"))).toBe(false);
  });
});
