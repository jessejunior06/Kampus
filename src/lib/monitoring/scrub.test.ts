import { describe, expect, test } from "vitest";
import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";
import { redact, scrubBreadcrumb, scrubEvent, stripQuery } from "./scrub";

describe("redact", () => {
  test("hides emails, phone numbers, handover codes, tokens and JWTs", () => {
    const text = "ama@example.com +233241234567 0241234567 code 123456 "
      + "token AbCdEfGhIjKlMnOpQrStUvWxYz012345 jwt eyJhbGciOi.eyJzdWIiOi.c2lnbmF0dXJl";
    const out = redact(text);
    expect(out).not.toMatch(/ama@example\.com|233241234567|0241234567|123456|AbCdEfGh|eyJ/);
    expect(out).toContain("[email]");
    expect(out).toContain("[phone]");
  });

  test("leaves ordinary error text alone", () => {
    expect(redact("Cannot read properties of undefined (reading 'title')"))
      .toBe("Cannot read properties of undefined (reading 'title')");
  });
});

describe("stripQuery", () => {
  test("drops the query and hash, keeps the path", () => {
    expect(stripQuery("https://slydthru.app/handover/scan?t=secret#x")).toBe("https://slydthru.app/handover/scan");
    expect(stripQuery("/login?next=/chats")).toBe("/login");
    expect(stripQuery(undefined)).toBeUndefined();
  });
});

describe("scrubEvent", () => {
  const event = (): ErrorEvent => ({
    type: undefined,
    message: "Failed for ama@example.com",
    user: { id: "u1", email: "ama@example.com", ip_address: "1.2.3.4" },
    request: {
      url: "https://slydthru.app/chats/1?draft=hello",
      query_string: "draft=hello",
      cookies: { sb: "session" },
      headers: { cookie: "sb=session", authorization: "Bearer x", "user-agent": "Chrome" },
      data: { body: "Meet me at the library" },
    },
    extra: { body: "Meet me at the library" },
    exception: { values: [{ type: "Error", value: "duplicate key (display_name)=(ama@example.com)" }] },
    breadcrumbs: [
      { category: "console", message: "message body here" },
      { category: "navigation", data: { from: "/a?x=1", to: "/b?y=2" } },
    ],
  });

  test("sends no user, cookies, headers, body or extra data", () => {
    const out = scrubEvent(event())!;
    expect(out.user).toBeUndefined();
    expect(out.extra).toBeUndefined();
    expect(out.request).toEqual({ url: "https://slydthru.app/chats/1" });
  });

  test("redacts personal data in messages and exception text", () => {
    const out = scrubEvent(event())!;
    expect(out.message).toBe("Failed for [email]");
    expect(out.exception?.values?.[0].value).toBe("duplicate key (display_name)=([email])");
  });

  test("keeps only safe breadcrumbs, without queries", () => {
    const out = scrubEvent(event())!;
    expect(out.breadcrumbs).toEqual([{ category: "navigation", data: { from: "/a", to: "/b" } }]);
  });

  test("does not change the event it was given", () => {
    const original = event();
    scrubEvent(original);
    expect(original.user?.email).toBe("ama@example.com");
  });
});

describe("scrubBreadcrumb", () => {
  test("drops console logs, clicks and anything unknown", () => {
    for (const category of ["console", "ui.click", "ui.input", "custom"]) {
      expect(scrubBreadcrumb({ category, message: "text" })).toBeNull();
    }
  });

  test("keeps fetch calls as method, path and status only", () => {
    const crumb: Breadcrumb = {
      category: "fetch",
      data: { method: "POST", url: "https://x.supabase.co/rest/v1/messages?id=eq.1", status_code: 201, body: "hi" },
    };
    expect(scrubBreadcrumb(crumb)).toEqual({
      category: "fetch",
      data: { method: "POST", url: "https://x.supabase.co/rest/v1/messages", status_code: 201 },
    });
  });
});
