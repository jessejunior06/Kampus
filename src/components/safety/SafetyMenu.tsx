"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { ReportFlow, type ReportTargetRef } from "@/components/safety/ReportFlow";
import { Button } from "@/components/ui/Button";
import { NETWORK_ERROR } from "@/lib/post-json";
import { blockPrompt } from "@/lib/safety/input";

type BlockTarget = { userId: string; name: string; /** Where to go once blocked. */ after: string };
type Props = { report: ReportTargetRef; block?: BlockTarget };

const ITEM = "block w-full px-4 py-2.5 text-left hover:bg-ink/[0.06]";

function BlockConfirm({ target, onCancel }: { target: BlockTarget; onCancel: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/blocks/${target.userId}`, { method: "PUT" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(typeof data.error === "string" ? data.error : NETWORK_ERROR);
        return;
      }
      router.replace(target.after);
      router.refresh();
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-ink/40" onClick={onCancel}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="block-title" onClick={(e) => e.stopPropagation()}
        className="mx-auto w-full max-w-md space-y-4 rounded-t border-t border-ink/10 bg-paper p-5">
        <p id="block-title" className="font-medium">{blockPrompt(target.name)}</p>
        {error && <p role="alert" className="text-sm">{error}</p>}
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onCancel}>Cancel</Button>
          <Button className="flex-1" disabled={busy} onClick={() => void confirm()}>{busy ? "Blocking" : "Block"}</Button>
        </div>
      </div>
    </div>
  );
}

/** The ⋯ menu on a post or a chat: Report, and Block the person behind it. */
export function SafetyMenu({ report, block }: Props) {
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [blocking, setBlocking] = useState(false);

  return (
    <div className="relative">
      <button type="button" aria-label="More options" aria-expanded={menu} onClick={() => setMenu((m) => !m)}
        className="rounded-pill p-2 hover:bg-ink/[0.06]">
        <MoreHorizontal aria-hidden strokeWidth={1.8} className="h-6 w-6" />
      </button>
      {menu && (
        <ul role="menu" className="absolute right-0 top-full z-20 w-48 overflow-hidden rounded border border-ink/10 bg-paper">
          <li role="none">
            <button role="menuitem" type="button" className={ITEM} onClick={() => { setMenu(false); setReporting(true); }}>
              Report
            </button>
          </li>
          {block && (
            <li role="none">
              <button role="menuitem" type="button" className={ITEM} onClick={() => { setMenu(false); setBlocking(true); }}>
                Block {block.name}
              </button>
            </li>
          )}
        </ul>
      )}
      <ReportFlow {...report} open={reporting} onClose={() => setReporting(false)} />
      {block && blocking && <BlockConfirm target={block} onCancel={() => setBlocking(false)} />}
    </div>
  );
}
