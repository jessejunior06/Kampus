import { AppState } from "react-native";
import { createClient } from "@supabase/supabase-js";
import { secureStorage } from "./secure-storage";

// The app's Supabase client: signs in with the email code and keeps the session in
// secure storage (docs/mobile-plan.md). Only the public URL and anon key: every read
// and write goes through RLS. SECURITY: the service-role key never goes in the app.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

// The website address is needed too: sign-in and Turnstile go through its API.
export const isConfigured = Boolean(url && anonKey && process.env.EXPO_PUBLIC_API_URL);

export const supabase = createClient(url || "http://localhost", anonKey || "missing", {
  auth: { storage: secureStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

// Refresh the session only while the app is open, as Supabase recommends for React Native.
AppState.addEventListener("change", (state) => {
  if (state === "active") supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
