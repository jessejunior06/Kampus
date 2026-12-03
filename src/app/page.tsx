import Link from "next/link";

// Placeholder until §12 Week 1 task 7 (home feed) is built.
export default function Home() {
  return (
    <main className="mx-auto max-w-sm space-y-4 px-4 py-16">
      <p className="font-display text-[40px] font-extrabold">Kampus<span className="text-accent">.</span></p>
      <p className="text-ink-soft">Buy and sell with verified students on your campus. The feed is being built.</p>
      <Link href="/style" className="text-indigo underline">Design reference</Link>
    </main>
  );
}
