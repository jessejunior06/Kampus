// LOCAL TESTING ONLY. Prints a sign-in code for an email, without sending an email.
// Needed until Resend has a verified domain: until then it only delivers to the owner's address.
//
//   npm run dev:otp -- someone@example.com
//
// Then on localhost:3000/login, choose Create account (new) or Sign in, enter the same email,
// press send (the email will fail; that's fine), and type the printed code.
//
// SECURITY: this adds no new power. It uses SUPABASE_SERVICE_ROLE_KEY, which can already sign in
// as anyone; that key must stay in .env.local only. The script refuses to run in production or
// when APP_ORIGIN points anywhere but localhost, and it is never part of the app or the build.
// The code goes to this terminal only: never into app logs (§10).
import { pathToFileURL } from "node:url";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns why the helper must not run, or null when it's safe (local development only). */
export function refusalReason(env, email) {
  if (env.NODE_ENV === "production") return "Refusing to run with NODE_ENV=production.";
  const origin = (env.APP_ORIGIN ?? "").trim();
  if (origin) {
    let host;
    try {
      host = new URL(origin).hostname;
    } catch {
      return "APP_ORIGIN isn't a valid URL.";
    }
    if (!LOCAL_HOSTS.has(host)) return `Refusing to run: APP_ORIGIN is ${origin}, not localhost.`;
  }
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.";
  }
  if (!email || !EMAIL.test(email)) return "Usage: npm run dev:otp -- someone@example.com";
  return null;
}

async function main() {
  const nextEnv = await import("@next/env");
  const loadEnvConfig = nextEnv.loadEnvConfig ?? nextEnv.default.loadEnvConfig;
  loadEnvConfig(process.cwd(), true);
  const email = (process.argv[2] ?? "").trim().toLowerCase();

  const reason = refusalReason(process.env, email);
  if (reason) {
    console.error(reason);
    process.exit(1);
  }

  const { createClient } = await import("@supabase/supabase-js");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Creates the auth user if it doesn't exist yet, then returns its one-time code. No email is sent.
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !data?.properties?.email_otp) {
    console.error(`Couldn't get a code: ${error?.message ?? "no code returned"}`);
    process.exit(1);
  }
  console.log(`Sign-in code for ${email}: ${data.properties.email_otp}`);
  console.log("Use it once on localhost:3000/login. It expires like an emailed code.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
