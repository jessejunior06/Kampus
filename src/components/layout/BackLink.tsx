import Link from "next/link";
import { ArrowLeft } from "lucide-react";

type Props = { href: string; label: string };

/** Back arrow at the top of a screen that has no tab bar. `label` is read out by screen readers. */
export function BackLink({ href, label }: Props) {
  return (
    <Link href={href} aria-label={label} className="-ml-2 inline-flex self-start rounded-pill p-2 hover:bg-ink/[0.06]">
      <ArrowLeft aria-hidden strokeWidth={1.8} className="h-6 w-6" />
    </Link>
  );
}
