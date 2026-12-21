import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { Bone, LoadingScreen, PostCardPlaceholder, RowPlaceholder } from "./Placeholders";

describe("loading placeholders", () => {
  test("a loading screen tells screen readers what's loading and is marked busy", () => {
    const html = renderToStaticMarkup(createElement(LoadingScreen, { label: "Loading chats" }));
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('role="status"');
    expect(html).toContain("Loading chats");
  });

  test("shapes are hidden from screen readers and only pulse when motion is allowed", () => {
    const html = renderToStaticMarkup(createElement(Bone, { className: "h-4 w-20" }));
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("motion-safe:animate-pulse");
    expect(html).not.toContain("shadow");
  });

  test("a shape keeps the caller's corners instead of adding its own", () => {
    expect(renderToStaticMarkup(createElement(Bone, { className: "h-9 w-9 rounded-full" }))).not.toContain("rounded-sm");
    expect(renderToStaticMarkup(createElement(Bone, { className: "h-4" }))).toContain("rounded-sm");
  });

  test("cards and rows are made of shapes only, no text", () => {
    for (const el of [createElement(PostCardPlaceholder), createElement(RowPlaceholder)]) {
      const html = renderToStaticMarkup(el);
      expect(html.replace(/<[^>]+>/g, "")).toBe("");
    }
  });
});
