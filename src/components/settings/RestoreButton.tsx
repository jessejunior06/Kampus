"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { postJson } from "@/lib/post-json";
import { ErrorLine } from "./SettingsRow";
import { useAction } from "./useAction";

/** Undoes "Delete my account" during the grace period. */
export function RestoreButton() {
  const router = useRouter();
  const { busy, error, run } = useAction();

  async function restore() {
    const res = await run(() => postJson("/api/account/restore", {}));
    if (!res) return;
    router.replace(res.data.next ?? "/");
    router.refresh();
  }

  return (
    <div className="space-y-2">
      <Button size="lg" className="w-full" disabled={busy} onClick={restore}>
        {busy ? "Restoring" : "Restore my account"}
      </Button>
      <ErrorLine error={error} />
    </div>
  );
}
