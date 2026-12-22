/**
 * An Expo push token, as the app gets it from expo-notifications. Same rule as the
 * push_tokens check (migration 32): anything else is refused before it reaches the database.
 */
export const EXPO_TOKEN_PATTERN = /^ExponentPushToken\[[A-Za-z0-9_-]{1,200}\]$/;
export const PUSH_PLATFORMS = ["ios", "android"] as const;
export type PushPlatform = (typeof PUSH_PLATFORMS)[number];

export type ExpoRegistration = { token: string; platform: PushPlatform };

/** The app's { token, platform } body, or null for anything else. */
export function parseExpoRegistration(body: unknown): ExpoRegistration | null {
  if (typeof body !== "object" || body === null) return null;
  const { token, platform } = body as Record<string, unknown>;
  if (typeof token !== "string" || !EXPO_TOKEN_PATTERN.test(token)) return null;
  if (platform !== "ios" && platform !== "android") return null;
  return { token, platform };
}
