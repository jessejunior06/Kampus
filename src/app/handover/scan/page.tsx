import type { Metadata } from "next";
import { HandoverScanner } from "@/components/handover/HandoverScanner";
import { BackLink } from "@/components/layout/BackLink";
import { requireActiveAccount } from "@/lib/auth/account";

export const metadata: Metadata = { title: "Confirm a handover · SlydThru" };

/** §9 /handover/scan: the seller scans the buyer's QR, or types the 6-digit code. */
export default async function ScanHandoverPage() {
  await requireActiveAccount();
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 pb-10 pt-4">
      <BackLink href="/" label="Back to the feed" />
      <h1 className="mt-4 font-display text-[28px] font-extrabold tracking-tight">Confirm a handover</h1>
      <p className="mt-2 text-ink-soft">
        Once the buyer has the item, scan the code on their phone. You both get a receipt.
      </p>
      <div className="mt-6">
        <HandoverScanner />
      </div>
    </main>
  );
}
