"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { toJpeg } from "@/lib/media/to-jpeg";
import { NETWORK_ERROR } from "@/lib/post-json";
import { AVATAR_EDGE } from "@/lib/profile/avatar";

type Props = {
  /** The current photo; the profile header above shows it and updates on refresh. */
  avatarUrl?: string;
  /** /style: no saving. */
  live?: boolean;
};

/** Add / Change / Remove your profile photo (migration 23). Every photo is scanned before it shows. */
export function AvatarEditor({ avatarUrl, live = true }: Props) {
  const router = useRouter();
  const [url, setUrl] = useState(avatarUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function save(method: "PUT" | "DELETE", body?: FormData): Promise<{ avatarUrl?: string } | null> {
    const res = await fetch("/api/profile/avatar", { method, body });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(typeof data.error === "string" ? data.error : NETWORK_ERROR);
      return null;
    }
    return data;
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await toJpeg(file, AVATAR_EDGE);
      if (!live) {
        setUrl(URL.createObjectURL(blob));
        return;
      }
      // The server re-checks, strips and scans: the resize here only keeps uploads small.
      const form = new FormData();
      form.append("photo", blob, "photo.jpg");
      const data = await save("PUT", form);
      if (data) {
        setUrl(data.avatarUrl);
        router.refresh();
      }
    } catch {
      setError("Couldn't read that photo. Try a different one.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      if (live && !(await save("DELETE"))) return;
      setUrl(undefined);
      if (live) router.refresh();
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? "Saving" : url ? "Change photo" : "Add photo"}
        </Button>
        {url && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => void remove()}>Remove photo</Button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Choose a profile photo"
        onChange={(e) => void pick(e.target.files?.[0])} />
      {error && <p role="alert" className="text-sm text-ink">{error}</p>}
    </div>
  );
}
