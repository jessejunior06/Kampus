"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { postJson } from "@/lib/post-json";
import { ErrorLine, SettingsBlock } from "./SettingsRow";
import { useAction } from "./useAction";

export type SessionItem = { id: string; device: string; lastActive: string; isCurrent: boolean };

/** §9 Active sessions — device list and "Log out all devices" (§10). */
export function SessionsSection({ sessions }: { sessions: SessionItem[] }) {
  const router = useRouter();
  const { busy, error, run } = useAction();

  async function revoke(id: string) {
    if (await run(() => postJson("/api/settings/sessions", { action: "revoke", id }))) router.refresh();
  }

  async function logoutAll() {
    const res = await run(() => postJson("/api/settings/sessions", { action: "logout_all" }));
    if (!res) return;
    router.replace(res.data.next ?? "/login");
    router.refresh();
  }

  return (
    <SettingsBlock title="Active sessions" id="sessions">
      <ul className="divide-y divide-ink/10 border-y border-ink/10">
        {sessions.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-[15px]">{s.device}</p>
              <p className="font-mono text-xs text-ink-soft">{s.isCurrent ? "This device" : `Active ${s.lastActive}`}</p>
            </div>
            {!s.isCurrent && (
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => revoke(s.id)}>Log out</Button>
            )}
          </li>
        ))}
      </ul>
      <p className="text-sm text-ink-soft">A device you log out may stay signed in for up to an hour.</p>
      <Button variant="outline" size="sm" disabled={busy} onClick={logoutAll}>Log out all devices</Button>
      <ErrorLine error={error} />
    </SettingsBlock>
  );
}
