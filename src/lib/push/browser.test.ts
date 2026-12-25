import { describe, expect, test } from "vitest";
import { applicationServerKey, needsHomeScreen } from "./browser";

describe("applicationServerKey", () => {
  test("decodes a base64url VAPID key to bytes", () => {
    expect(Array.from(applicationServerKey("AQID_-8"))).toEqual([1, 2, 3, 255, 239]);
  });
});

describe("needsHomeScreen", () => {
  const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15";
  const ANDROID = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile";

  test("an iPhone in Safari has to add SlydThru to the Home Screen first", () => {
    expect(needsHomeScreen(IPHONE, false)).toBe(true);
  });

  test("an iPhone already opened from the Home Screen doesn't", () => {
    expect(needsHomeScreen(IPHONE, true)).toBe(false);
  });

  test("Android never does", () => {
    expect(needsHomeScreen(ANDROID, false)).toBe(false);
  });
});
