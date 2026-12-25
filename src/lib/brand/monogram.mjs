// The "ST." monogram (decided by the user 2026-12-25): ink "ST" in Bricolage Grotesque
// ExtraBold (§8 display font) with the wordmark's orange dot, on paper. One drawing for the
// website's icon route (src/app/icons/[size]/route.tsx) and the app's icon files
// (scripts/make-icons.mjs), so every size comes from the same source.
// Plain JS so the Node script can import it too.
import { createElement as h } from "react";

export const INK = "#1C1917";
export const PAPER = "#F6F1E7";
export const ACCENT = "#E85D3F";
export const FONT_NAME = "Bricolage";
/** Relative to the repo root. SIL Open Font License, see fonts/OFL.txt. */
export const FONT_PATH = "src/lib/brand/fonts/BricolageGrotesque_800ExtraBold.ttf";

/**
 * The monogram as an element for next/og's ImageResponse, drawn on a 100-unit grid.
 * @param {{ size: number, scale?: number, background?: string | null, ink?: string, dot?: string }} options
 *   scale shrinks the letters inside the square (for Android's and the PWA's safe zones);
 *   background null leaves it transparent.
 */
export function monogram({ size, scale = 1, background = PAPER, ink = INK, dot = ACCENT }) {
  const u = (size * scale) / 100;
  return h(
    "div",
    {
      style: {
        width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center",
        background: background ?? "transparent",
      },
    },
    h(
      "div",
      { style: { display: "flex", alignItems: "flex-end" } },
      h("span", { style: { fontFamily: FONT_NAME, fontSize: 52 * u, lineHeight: 1, letterSpacing: -2 * u, color: ink } }, "ST"),
      h("div", { style: { width: 11 * u, height: 11 * u, borderRadius: 999, background: dot, marginLeft: 3 * u, marginBottom: 8.8 * u } }),
    ),
  );
}
