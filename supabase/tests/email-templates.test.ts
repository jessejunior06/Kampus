import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The sign-in emails pasted into Supabase (docs/email.md). Supabase fills {{ .Token }} with the code.
const DIR = path.resolve(__dirname, "../templates");
const TEMPLATES = ["sign-in-code.html", "new-account-code.html"];
const ALLOWED_FONTS = new Set([
  "'Bricolage Grotesque'", "'Gabarito'", "'Space Mono'",
  "Georgia", "serif", "Arial", "Helvetica", "sans-serif", "'Courier New'", "Courier", "monospace",
]);

function read(name: string): string {
  return readFileSync(path.join(DIR, name), "utf8");
}

function visibleText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ");
}

describe.each(TEMPLATES)("%s", (name) => {
  const html = read(name);

  it("shows the code exactly once", () => {
    expect(html.match(/\{\{ \.Token \}\}/g)).toHaveLength(1);
  });

  it("has no links, so a sign-in email never asks anyone to click", () => {
    expect(html).not.toMatch(/ConfirmationURL|TokenHash|RedirectTo|SiteURL/);
    expect(html).not.toMatch(/<a\s/i);
  });

  it("tells people never to share the code", () => {
    expect(visibleText(html)).toMatch(/never ask/i);
  });

  it("uses only the three brand fonts with plain fallbacks", () => {
    const families = [...html.matchAll(/font-family:\s*([^;"]+)/g)].map((m) => m[1]);
    expect(families.length).toBeGreaterThan(0);
    for (const family of families) {
      for (const font of family.split(",").map((f) => f.trim())) {
        expect(ALLOWED_FONTS.has(font), `${font} in ${name}`).toBe(true);
      }
    }
  });

  it("keeps the brand rules: paper, ink, one orange dot, no shadows, no cheer", () => {
    expect(html).toContain("#F6F1E7");
    expect(html).toContain("#1C1917");
    expect(html.match(/#E85D3F/g)).toHaveLength(1);
    expect(html).not.toMatch(/box-shadow|gradient/i);
    const text = visibleText(html);
    expect(text).not.toContain("!");
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
