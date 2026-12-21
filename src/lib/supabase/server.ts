import "server-only";
import { cookies, headers } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";
import { hardenCookieOptions } from "@/lib/auth/flow";
import { readBearer } from "@/lib/auth/bearer";

/**
 * Per-request client acting as the signed-in user (RLS applies). The website signs in
 * with its httpOnly cookie; the mobile app with a bearer token (docs/mobile-plan.md).
 * A request with a token uses only the token: its cookies are ignored.
 */
export async function createUserClient(): Promise<SupabaseClient> {
  const token = readBearer(await headers());
  if (token) {
    return createClient(serverEnv.supabaseUrl(), serverEnv.supabaseAnonKey(), {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  const cookieStore = await cookies();
  return createServerClient(serverEnv.supabaseUrl(), serverEnv.supabaseAnonKey(), {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        for (const { name, value, options } of toSet) {
          cookieStore.set(name, value, hardenCookieOptions(options, process.env.NODE_ENV === "production"));
        }
      },
    },
  }) as unknown as SupabaseClient;
}

/**
 * The signed-in user, verified by Supabase: the app's token when there is one, else the
 * cookie session. Use this instead of `supabase.auth.getUser()`, which only sees cookies.
 */
export async function getRequestUser(supabase: SupabaseClient): Promise<User | null> {
  const token = readBearer(await headers());
  const { data } = token ? await supabase.auth.getUser(token) : await supabase.auth.getUser();
  return data.user ?? null;
}
