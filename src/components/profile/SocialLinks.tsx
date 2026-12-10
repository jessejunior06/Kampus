import { ExternalLink } from "lucide-react";
import type { SocialLinkView } from "@/lib/profile/load";
import { isSocialUrl, PLATFORM_LABEL, socialLabel } from "@/lib/profile/socials";

/** Another student's social links, as many as their visibility settings let this viewer see. */
export function SocialLinks({ links }: { links: SocialLinkView[] }) {
  // SECURITY: XSS — render only links that pass the platform check, even though the DB enforces it too
  const safe = links.filter((l) => isSocialUrl(l.platform, l.url));
  if (safe.length === 0) return null;
  return (
    <ul className="divide-y divide-ink/10 rounded border border-ink/10">
      {safe.map((link) => (
        <li key={link.platform}>
          <a href={link.url} target="_blank" rel="noopener noreferrer nofollow"
            className="flex items-center gap-3 px-3 py-3 hover:bg-ink/[0.03]">
            <span className="w-24 shrink-0 text-sm font-medium">{PLATFORM_LABEL[link.platform]}</span>
            <span className="min-w-0 flex-1 truncate text-sm text-indigo">{socialLabel(link.url)}</span>
            <ExternalLink aria-hidden strokeWidth={1.8} className="h-4 w-4 shrink-0 text-ink-soft" />
          </a>
        </li>
      ))}
    </ul>
  );
}
