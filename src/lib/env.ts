import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export const serverEnv = {
  supabaseUrl: () => required("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseAnonKey: () => required("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  supabaseServiceRoleKey: () => required("SUPABASE_SERVICE_ROLE_KEY"),
  turnstileSecret: () => required("TURNSTILE_SECRET_KEY"),
  upstashUrl: () => process.env.UPSTASH_REDIS_REST_URL,
  upstashToken: () => process.env.UPSTASH_REDIS_REST_TOKEN,
  // Optional: without them every photo is held for review (fail closed, §10).
  sightengineUser: () => process.env.SIGHTENGINE_API_USER || undefined,
  sightengineSecret: () => process.env.SIGHTENGINE_API_SECRET || undefined,
};
