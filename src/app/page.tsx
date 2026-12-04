import Link from "next/link";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { requireAccountPath } from "@/lib/auth/account";

// Placeholder until §12 Week 1 task 7 (home feed) is built.
export default async function Home() {
  const { profile } = await requireAccountPath("/");
  return (
    <main className="mx-auto max-w-sm space-y-4 px-5 py-14">
      <p className="font-display text-[40px] font-extrabold">Kampus<span className="text-accent">.</span></p>
      <p className="text-ink">Signed in as {profile?.display_name}.</p>
      <p className="text-ink-soft">The feed is being built.</p>
      <Link href="/style" className="block text-indigo underline">Design reference</Link>
      <LogoutButton />
    </main>
  );
}
