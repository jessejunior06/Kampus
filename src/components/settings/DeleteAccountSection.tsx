"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, INPUT_CLASS } from "@/components/ui/Field";
import { GRACE_DAYS, isDeleteConfirmation } from "@/lib/account/deletion";
import { postJson } from "@/lib/post-json";
import { turnOffPush } from "@/lib/push/browser";
import { ErrorLine, SettingsBlock } from "./SettingsRow";
import { useAction } from "./useAction";

/** §9 Delete my account — 30-day grace, "Type DELETE to confirm". */
export function DeleteAccountSection() {
  const router = useRouter();
  const { busy, error, run } = useAction();
  const [confirm, setConfirm] = useState("");

  async function remove() {
    await turnOffPush().catch(() => undefined);
    const res = await run(() => postJson("/api/account/delete", { confirm }));
    if (!res) return;
    router.replace(res.data.next ?? "/login");
    router.refresh();
  }

  return (
    <SettingsBlock title="Delete my account" id="delete">
      <p className="text-sm text-ink-soft">
        Your profile, posts and comments disappear now and every device is logged out. Sign in within {GRACE_DAYS} days
        to undo it. After that, everything is deleted for good.
      </p>
      <Field label="Type DELETE to confirm">
        <input className={INPUT_CLASS} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
      </Field>
      <Button variant="outline" size="sm" disabled={busy || !isDeleteConfirmation(confirm)} onClick={remove}>
        {busy ? "Deleting" : "Delete my account"}
      </Button>
      <ErrorLine error={error} />
    </SettingsBlock>
  );
}
