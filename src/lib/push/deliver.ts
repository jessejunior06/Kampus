import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PushPayload } from "./copy";
import { sendExpoPush } from "./expo";
import { sendPush } from "./send";

/**
 * One notification to every device of the given users: browsers by web push (when VAPID
 * keys are set) and the phone app through Expo (mobile plan phase 6). Same payload, so the
 * §10 wording rules (never message or comment text) hold on both.
 */
export async function pushEverywhere(admin: SupabaseClient, userIds: readonly string[], payload: PushPayload): Promise<void> {
  await Promise.all([sendPush(admin, userIds, payload), sendExpoPush(admin, userIds, payload)]);
}
