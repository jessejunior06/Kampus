import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { FONT_NAME, FONT_PATH, monogram } from "@/lib/brand/monogram.mjs";

// App icon for the manifest and push notifications: the "ST." monogram on paper
// (decided by the user 2026-12-25). Sizes are fixed.
const SIZES = new Set([96, 192, 512]);
// The 512 icon is also the maskable one: keep the letters inside its 80% safe circle.
const SAFE_SCALE = 0.9;

let font: Promise<Buffer> | null = null;
const loadFont = () => (font ??= readFile(path.join(process.cwd(), FONT_PATH)));

export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const size = Number((await ctx.params).size);
  if (!SIZES.has(size)) return new Response("Not found.", { status: 404 });
  return new ImageResponse(monogram({ size, scale: SAFE_SCALE }), {
    width: size,
    height: size,
    fonts: [{ name: FONT_NAME, data: await loadFont(), weight: 800, style: "normal" }],
    headers: { "Cache-Control": "public, max-age=86400" },
  });
}
