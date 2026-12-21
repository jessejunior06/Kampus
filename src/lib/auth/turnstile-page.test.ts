import { describe, expect, it } from "vitest";
import { turnstilePageHtml } from "./turnstile-page";

describe("turnstilePageHtml", () => {
  it("puts the site key in the widget", () => {
    const html = turnstilePageHtml("0x4AAAAAAA_abc-123");
    expect(html).toContain('data-sitekey="0x4AAAAAAA_abc-123"');
  });

  it("loads only Cloudflare's script", () => {
    const html = turnstilePageHtml("key");
    const sources = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]);
    expect(sources).toEqual(["https://challenges.cloudflare.com/turnstile/v0/api.js"]);
  });

  it("drops a site key that could break out of the attribute", () => {
    const html = turnstilePageHtml('x"><script>alert(1)</script>');
    expect(html).toContain('data-sitekey=""');
    expect(html).not.toContain("alert(1)");
  });

  it("hands tokens to the app's web view and clears them on expiry or error", () => {
    const html = turnstilePageHtml("key");
    expect(html).toContain("ReactNativeWebView");
    expect(html).toContain('data-expired-callback="kampusClear"');
    expect(html).toContain('data-error-callback="kampusClear"');
  });

  it("is not indexed", () => {
    expect(turnstilePageHtml("key")).toContain('<meta name="robots" content="noindex">');
  });
});
