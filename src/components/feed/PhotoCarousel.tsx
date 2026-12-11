"use client";
import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

type Props = {
  urls: string[];
  title: string;
  /** Feed cards: each photo opens the post. */
  href?: string;
  /** Post page: bordered and rounded. Feed cards run edge to edge. */
  framed?: boolean;
};

const ARROW = "absolute top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-pill border border-ink/10 "
  + "bg-paper text-ink opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100";

/**
 * Square photos you swipe through (scroll snap, no library). With more than one:
 * a "1/3" counter on the photo, dots below it, and arrows for mouse users.
 */
export function PhotoCarousel({ urls, title, href, framed = false }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const count = urls.length;

  function onScroll() {
    const el = scroller.current;
    if (el && el.clientWidth) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  }
  function go(to: number) {
    const el = scroller.current;
    el?.scrollTo({ left: to * el.clientWidth, behavior: "smooth" });
  }
  const wrap = (child: ReactNode) =>
    href ? <Link href={href} tabIndex={-1} aria-hidden className="block h-full">{child}</Link> : child;

  const frame = cn("aspect-square bg-ink/[0.05]", framed && "overflow-hidden rounded border border-ink/10");
  if (count === 0) return <div className={frame}>{wrap(null)}</div>;

  return (
    <div>
      <div className={cn("group relative", frame)}>
        <div ref={scroller} onScroll={onScroll}
          className="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {urls.map((url, i) => (
            <div key={url} className="h-full w-full shrink-0 snap-center">
              {wrap(
                // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URLs, see §10
                <img src={url} alt={count > 1 ? `${title}, photo ${i + 1} of ${count}` : title}
                  loading={i === 0 ? "eager" : "lazy"} draggable={false} className="h-full w-full object-cover" />,
              )}
            </div>
          ))}
        </div>
        {count > 1 && (
          <>
            <span className="pointer-events-none absolute right-3 top-3 rounded-pill bg-ink/70 px-2 py-0.5 font-mono text-xs text-paper">
              {index + 1}/{count}
            </span>
            {index > 0 && (
              <button type="button" onClick={() => go(index - 1)} aria-label="Previous photo" className={`${ARROW} left-2`}>
                <ChevronLeft aria-hidden strokeWidth={2.4} className="h-4 w-4" />
              </button>
            )}
            {index < count - 1 && (
              <button type="button" onClick={() => go(index + 1)} aria-label="Next photo" className={`${ARROW} right-2`}>
                <ChevronRight aria-hidden strokeWidth={2.4} className="h-4 w-4" />
              </button>
            )}
          </>
        )}
      </div>
      {count > 1 && (
        <div className="flex justify-center gap-1.5 pt-2" aria-hidden>
          {urls.map((url, i) => (
            <span key={url} className={cn("h-1.5 w-1.5 rounded-full", i === index ? "bg-ink" : "bg-ink/20")} />
          ))}
        </div>
      )}
    </div>
  );
}
