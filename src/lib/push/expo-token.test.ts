import { describe, expect, test } from "vitest";
import { EXPO_TOKEN_PATTERN, parseExpoRegistration } from "./expo-token";

describe("parseExpoRegistration", () => {
  test("accepts an Expo token with ios or android", () => {
    expect(parseExpoRegistration({ token: "ExponentPushToken[abc_DEF-123]", platform: "ios" }))
      .toEqual({ token: "ExponentPushToken[abc_DEF-123]", platform: "ios" });
    expect(parseExpoRegistration({ token: "ExponentPushToken[x]", platform: "android" })?.platform).toBe("android");
  });

  test("refuses URLs, other formats, oversize tokens and other platforms", () => {
    for (const token of ["https://exp.host/x", "ExponentPushToken[]", "ExponentPushToken[a b]", "ExpoPushToken[x]",
      `ExponentPushToken[${"x".repeat(201)}]`, "ExponentPushToken[x]]"]) {
      expect(parseExpoRegistration({ token, platform: "ios" })).toBeNull();
    }
    expect(parseExpoRegistration({ token: "ExponentPushToken[x]", platform: "web" })).toBeNull();
    expect(parseExpoRegistration(null)).toBeNull();
    expect(parseExpoRegistration("ExponentPushToken[x]")).toBeNull();
  });

  test("the pattern matches the database check", () => {
    expect(EXPO_TOKEN_PATTERN.source).toBe("^ExponentPushToken\\[[A-Za-z0-9_-]{1,200}\\]$");
  });
});
