"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";
import { SALE_OPTIONS, saleDoneMessage, type SaleState } from "@/lib/posts/sale";

type Props = { postId: string; initial: SaleState; /** /style: no saving. */ live?: boolean };
type Label = (typeof SALE_OPTIONS)[number]["label"];

/** For sale | Reserved | Sold, on your own post (migration 24). */
export function SaleControl({ postId, initial, live = true }: Props) {
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const label = SALE_OPTIONS.find((o) => o.value === state)?.label ?? "For sale";

  async function change(next: Label) {
    const value = SALE_OPTIONS.find((o) => o.label === next)?.value;
    if (!value || value === state || busy) return;
    setBusy(true);
    setNote(null);
    try {
      if (live) {
        const res = await postJson(`/api/posts/${postId}/sale`, { state: value }, "PUT");
        if (!res.ok) {
          setNote(res.data.error ?? NETWORK_ERROR);
          return;
        }
      }
      setState(value);
      setNote(saleDoneMessage(value));
      if (live) router.refresh();
    } catch {
      setNote(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <SegmentedControl label="Sale status" options={SALE_OPTIONS.map((o) => o.label)} value={label} onChange={(v) => void change(v)} />
      {note && <p role="status" className="text-sm text-ink-soft">{note}</p>}
    </div>
  );
}
