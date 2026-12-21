import { turnstilePageHtml } from "@/lib/auth/turnstile-page";

// Public on purpose (PUBLIC_PATHS): the app shows this before anyone is signed in.
// No user data here, only the public site key.
export function GET(): Response {
  const html = turnstilePageHtml(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "");
  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
