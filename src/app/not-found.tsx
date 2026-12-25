import Link from "next/link";

/** §14: branded 404. */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 pb-10 pt-14">
      <p className="font-display text-[32px] font-extrabold tracking-tight">
        SlydThru<span className="text-accent">.</span>
      </p>
      <div className="mt-10 space-y-2">
        <p className="font-mono text-sm text-ink-soft">404</p>
        <h1 className="font-display text-[28px] font-extrabold tracking-tight">Nothing here</h1>
        <p className="text-ink-soft">The page moved, or the post was taken down.</p>
      </div>
      <Link
        href="/"
        className="mt-8 inline-flex h-10 w-fit items-center rounded-pill bg-ink px-5 text-[15px] font-medium text-paper hover:bg-ink/90"
      >
        Back to SlydThru
      </Link>
    </main>
  );
}
