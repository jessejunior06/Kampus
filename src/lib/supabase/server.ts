import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { serverEnv } from "@/lib/env";
import { hardenCookieOptions } from "@/lib/auth/flow";

/** Per-request client acting as the signed-in user (RLS applies). */
export async function createUserClient() {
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
  });
}
