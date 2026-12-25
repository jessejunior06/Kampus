import { Platform } from "react-native";
import { isRunningInExpoGo } from "expo";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { postJson } from "./api";

// Push for the app (mobile plan phase 6, migration 32). The server sends through Expo with the
// same wording rules as web push: who and where, never message or comment text (§10).
// SECURITY: the token lets anyone push to this phone, so it's kept in secure storage, never logged.

const TOKEN_KEY = "kampus.push-token";
const CHANNEL = "default";

export type PushState = "on" | "off" | "blocked" | "unavailable";

/** EAS project id: set by `eas init`, needed to get an Expo push token. */
const projectId = (): string | undefined =>
  Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

/** Expo Go can't receive pushes (Expo SDK 53+); a development or store build can. */
export const pushAvailable = (): boolean => !isRunningInExpoGo() && Boolean(projectId());

/** Android 13+ needs a channel before it shows the permission prompt or hands out a token. */
async function ensureChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: "SlydThru", importance: AndroidImportance.DEFAULT,
  });
}

export async function pushState(): Promise<PushState> {
  if (!pushAvailable()) return "unavailable";
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && !permission.canAskAgain) return "blocked";
  return permission.granted && (await SecureStore.getItemAsync(TOKEN_KEY)) ? "on" : "off";
}

/** Asks permission, gets this phone's Expo token and registers it for the signed-in account. */
export async function startPush(): Promise<{ state: PushState; error?: string }> {
  if (!pushAvailable()) return { state: "unavailable" };
  await ensureChannel();
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return { state: permission.canAskAgain ? "off" : "blocked" };
  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: projectId() });
    const platform = Platform.OS === "android" ? "android" : "ios";
    const res = await postJson("/api/push/expo", { token, platform });
    if (!res.ok) return { state: "off", error: res.error };
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    return { state: "on" };
  } catch {
    return { state: "off", error: "Couldn't turn on notifications. Check your connection and try again." };
  }
}

/** Forgets this phone on the server (while still signed in) and here. Safe to call when push was never on. */
export async function stopPush(): Promise<void> {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (!token) return;
  await postJson("/api/push/expo", { token }, "DELETE").catch(() => undefined);
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}
