"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";
import type { PostKind } from "@/lib/posts/input";
import { saleDoneMessage, saleOptions, type SaleState } from "@/lib/posts/sale";

type Props = { postId: string; initial: SaleState; kind?: PostKind; /** /style: no saving. */ live?: boolean };

/** For sale | Reserved | Sold on your own post (migration 24); Still looking | Found on a request. */
export function SaleControl({ postId, initial, kind = "offer", live = true }: Props) {
  const options = saleOptions(kind);
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const label = options.find((o) => o.value === state)?.label ?? options[0].label;

  async function change(next: string) {
    const value = options.find((o) => o.label === next)?.value;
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
      setNote(saleDoneMessage(value, kind));
      if (live) router.refresh();
    } catch {
      setNote(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <SegmentedControl label={kind === "wanted" ? "Request status" : "Sale status"} options={options.map((o) => o.label)} value={label} onChange={(v) => void change(v)} />
      {note && <p role="status" className="text-sm text-ink-soft">{note}</p>}
    </div>
  );
}
