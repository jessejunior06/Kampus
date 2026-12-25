import type { Href } from "expo-router";
import type { AccountSummary } from "@/lib/auth/app-session";
import { api } from "./api";
import { clearPersonalData } from "./local-store";
import { stopPush } from "./push";
import { supabase } from "./supabase";

export type AccountState =
  | { kind: "signed-out" }
  | { kind: "second-factor" }
  | { kind: "ready"; account: AccountSummary }
  | { kind: "error"; error: string };

/** Where the app's screens are for each of the website's account paths. */
const SCREENS: Record<string, Href> = {
  "/": "/home",
  "/onboarding": "/onboarding",
  "/suspended": "/suspended",
  "/restore": "/restore",
  "/username": "/username",
};

export function screenFor(next: string): Href {
  return SCREENS[next] ?? "/home";
}

/** Who is signed in on this phone, and which screen they belong on. */
export async function loadAccount(): Promise<AccountState> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { kind: "signed-out" };
  const res = await api<AccountSummary>("/api/account/me");
  if (res.ok) return { kind: "ready", account: res.data };
  if (res.code === "second_factor") return { kind: "second-factor" };
  if (res.status === 401) {
    await signOut();
    return { kind: "signed-out" };
  }
  return { kind: "error", error: res.error };
}

/** Signs this phone out only (other devices stay signed in), and stops its pushes first. */
export async function signOut(): Promise<void> {
  await stopPush().catch(() => {});
  await clearPersonalData();
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
}
