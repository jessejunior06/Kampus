import { describe, expect, test } from "vitest";
import { isPushServiceUrl, parseSubscription } from "./subscription";

const KEYS = { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" };

describe("isPushServiceUrl", () => {
  test.each([
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/QGx",
    "https://wns2-par02p.notify.windows.com/w/?token=abc",
  ])("allows %s", (url) => expect(isPushServiceUrl(url)).toBe(true));

  test.each([
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://fcm.googleapis.com.evil.example/x",
    "https://localhost/push",
    "https://169.254.169.254/latest",
    "https://notify.windows.com.evil.example/x",
    "https://evilnotify.windows.com/x",
    "not a url",
  ])("refuses %s", (url) => expect(isPushServiceUrl(url)).toBe(false));
});

describe("parseSubscription", () => {
  test("accepts what PushSubscription.toJSON() gives", () => {
    const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", expirationTime: null, keys: KEYS };
    expect(parseSubscription(sub)).toEqual({ endpoint: sub.endpoint, p256dh: KEYS.p256dh, auth: KEYS.auth });
  });

  test.each([
    ["no keys", { endpoint: "https://fcm.googleapis.com/fcm/send/abc" }],
    ["unknown push service", { endpoint: "https://example.com/push", keys: KEYS }],
    ["key isn't base64url", { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { ...KEYS, auth: "a b<c>" } }],
    ["endpoint too long", { endpoint: `https://fcm.googleapis.com/${"a".repeat(1000)}`, keys: KEYS }],
    ["not an object", "hello"],
  ])("refuses: %s", (_name, input) => expect(parseSubscription(input)).toBeNull());
});
