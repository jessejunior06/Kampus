import { ImageResponse } from "next/og";

// App icon for the manifest and push notifications: ink square, paper "K"
// drawn from bars (no font), the wordmark's orange dot. Sizes are fixed.
const SIZES = new Set([96, 192, 512]);
const INK = "#1C1917";
const PAPER = "#F6F1E7";
const ACCENT = "#E85D3F";

export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const size = Number((await ctx.params).size);
  if (!SIZES.has(size)) return new Response("Not found.", { status: 404 });
  const u = size / 100; // draw on a 100-unit grid; the K sits inside the maskable safe zone
  const bar = { position: "absolute" as const, background: PAPER, borderRadius: 2 * u };

  return new ImageResponse(
    (
      <div style={{ width: size, height: size, background: INK, display: "flex", position: "relative" }}>
        <div style={{ ...bar, left: 30 * u, top: 26 * u, width: 11 * u, height: 48 * u }} />
        <div style={{ ...bar, left: 38 * u, top: 37 * u, width: 30 * u, height: 10 * u, transform: "rotate(-48deg)" }} />
        <div style={{ ...bar, left: 38 * u, top: 54 * u, width: 30 * u, height: 10 * u, transform: "rotate(48deg)" }} />
        <div style={{ position: "absolute", left: 66 * u, top: 63 * u, width: 11 * u, height: 11 * u, borderRadius: 999, background: ACCENT }} />
      </div>
    ),
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=86400" } },
  );
}
