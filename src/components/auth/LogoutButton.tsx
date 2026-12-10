"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";
import { turnOffPush } from "@/lib/push/browser";

/** Logs out this device and returns to /login. */
export function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function logout() {
    setBusy(true);
    setError(null);
    try {
      // A shared phone shouldn't keep getting this student's notifications.
      await turnOffPush();
      const res = await postJson("/api/auth/logout", {});
      if (!res.ok) {
        setError(res.data.error ?? NETWORK_ERROR);
        return;
      }
      router.replace("/login");
      router.refresh();
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button type="button" variant="outline" onClick={logout} disabled={busy}>
        {busy ? "Logging out" : "Log out"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-ink">
          {error}
        </p>
      )}
    </div>
  );
}
