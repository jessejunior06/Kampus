/**
 * Railway's health check (docs/deploy.md): proves the server answers. It touches no
 * database or session, so a short Supabase outage doesn't make Railway restart the site.
 */
export function GET(): Response {
  return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
}
