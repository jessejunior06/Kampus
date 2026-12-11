// Test harness: real Postgres (PGlite, in memory) + a minimal Supabase stub,
// with every migration applied in order.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const MIGRATIONS = path.resolve(__dirname, "../migrations");

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key);
  create schema storage;
  create table storage.buckets (
    id text primary key, name text not null, public boolean default false,
    file_size_limit bigint, allowed_mime_types text[]
  );
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$
    select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
  $$;
  create table auth.mfa_factors (
    id uuid primary key default gen_random_uuid(), user_id uuid not null, status text not null
  );
  create table auth.sessions (
    id uuid primary key default gen_random_uuid(), user_id uuid not null,
    created_at timestamptz default now(), updated_at timestamptz default now(),
    refreshed_at timestamp, not_after timestamptz, user_agent text
  );
  grant execute on function auth.jwt() to anon, authenticated;
  grant usage on schema auth, public to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated;
  -- Supabase's default privileges on the public schema
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

export async function createDb(): Promise<PGlite> {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(SUPABASE_STUB);
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(path.join(MIGRATIONS, file), "utf8"));
  }
  return db;
}

/** Runs one statement as a signed-in user (uid) or as anon (null), with RLS on. */
export async function asUser<T = Record<string, unknown>>(
  db: PGlite, uid: string | null, sql: string, params: unknown[] = [],
): Promise<T[]> {
  await db.exec("begin");
  try {
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid ?? ""]);
    await db.exec(`set local role ${uid ? "authenticated" : "anon"}`);
    const res = await db.query<T>(sql, params);
    await db.exec("commit");
    return res.rows;
  } catch (err) {
    await db.exec("rollback");
    throw err;
  }
}

type SessionClaims = { uid: string; aal?: "aal1" | "aal2"; sessionId?: string };

/** Like asUser, with the JWT claims Supabase adds: assurance level (aal) and session id. */
export async function asSession<T = Record<string, unknown>>(
  db: PGlite, { uid, aal = "aal1", sessionId }: SessionClaims, sql: string, params: unknown[] = [],
): Promise<T[]> {
  await db.exec("begin");
  try {
    const claims = JSON.stringify({ sub: uid, aal, ...(sessionId ? { session_id: sessionId } : {}) });
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
    await db.query("select set_config('request.jwt.claims', $1, true)", [claims]);
    await db.exec("set local role authenticated");
    const res = await db.query<T>(sql, params);
    await db.exec("commit");
    return res.rows;
  } catch (err) {
    await db.exec("rollback");
    throw err;
  }
}

type UserOpts ={ tier?: 0 | 1 | 2; cooldownPassed?: boolean };

/** Seeds a user as superuser (bypasses RLS). Returns the id. */
export async function createUser(db: PGlite, { tier = 0, cooldownPassed = false }: UserOpts = {}) {
  const id = randomUUID();
  await db.query("insert into auth.users (id) values ($1)", [id]);
  await db.query(
    `insert into profiles (id, display_name, tier, can_send_messages_after)
     values ($1, $2, $3, case when $4 then now() - interval '1 hour' else now() + interval '24 hours' end)`,
    [id, `user-${id.slice(0, 8)}`, tier, cooldownPassed],
  );
  return id;
}

export async function createPost(db: PGlite, authorId: string, status = "published") {
  const res = await db.query<{ id: string }>(
    "insert into posts (author_id, title, category, status) values ($1, 'Desk lamp', 'Tech', $2) returning id",
    [authorId, status],
  );
  return res.rows[0].id;
}
