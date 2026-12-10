"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { INPUT_CLASS, SELECT_CLASS } from "@/components/ui/Field";
import { NETWORK_ERROR } from "@/lib/post-json";
import {
  PLATFORM_LABEL, PLATFORMS, VISIBILITIES, VISIBILITY_LABEL,
  type Platform, type Visibility,
} from "@/lib/profile/socials";

export type SocialRowValue = { url: string; visibility: Visibility };
type Props = { initial: Partial<Record<Platform, SocialRowValue>>; /** /style: no saving. */ live?: boolean };

const PLACEHOLDER: Record<Platform, string> = {
  whatsapp: "https://wa.me/233…",
  instagram: "@username or link",
  snapchat: "username or link",
  tiktok: "@username or link",
  x: "@username or link",
};

async function saveLink(platform: Platform, value: SocialRowValue): Promise<{ url?: string | null; error?: string }> {
  const res = await fetch("/api/profile/socials", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ platform, ...value }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { error: typeof data.error === "string" ? data.error : NETWORK_ERROR };
  return { url: data.url ?? null };
}

function SocialRow({ platform, initial, live }: { platform: Platform; initial: SocialRowValue; live: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null);
  const dirty = value.url.trim() !== saved.url || value.visibility !== saved.visibility;
  const label = PLATFORM_LABEL[platform];

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!live) return;
    setBusy(true);
    setNote(null);
    try {
      const result = await saveLink(platform, value);
      if (result.error) {
        setNote({ text: result.error, error: true });
        return;
      }
      const next = { url: result.url ?? "", visibility: value.visibility };
      setSaved(next);
      setValue(next);
      setNote({ text: result.url ? "Saved." : "Removed.", error: false });
    } catch {
      setNote({ text: NETWORK_ERROR, error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2 py-3">
      <label htmlFor={`social-${platform}`} className="block text-sm font-medium">{label}</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input id={`social-${platform}`} type="text" inputMode="url" autoCapitalize="none" autoCorrect="off"
          spellCheck={false} value={value.url} placeholder={PLACEHOLDER[platform]} maxLength={220}
          onChange={(e) => setValue({ ...value, url: e.target.value })}
          className={`${INPUT_CLASS} min-w-0 sm:flex-1`} />
        <div className="flex gap-2">
          <select aria-label={`Who can see your ${label}`} value={value.visibility}
            onChange={(e) => setValue({ ...value, visibility: e.target.value as Visibility })}
            className={`${SELECT_CLASS} min-w-0 flex-1 sm:w-40 sm:flex-none`}>
            {VISIBILITIES.map((v) => <option key={v} value={v}>{VISIBILITY_LABEL[v]}</option>)}
          </select>
          <Button type="submit" size="md" variant={dirty ? "primary" : "outline"} disabled={!dirty || busy}
            className="h-11 shrink-0">
            {busy ? "Saving" : "Save"}
          </Button>
        </div>
      </div>
      {note && (
        <p role={note.error ? "alert" : "status"} className={`text-sm ${note.error ? "text-ink" : "text-ink-soft"}`}>
          {note.text}
        </p>
      )}
    </form>
  );
}

/** §9 /profile social links: 5 rows, each a link and who can see it (default Nobody). */
export function SocialLinksEditor({ initial, live = true }: Props) {
  return (
    <div className="divide-y divide-ink/10">
      {PLATFORMS.map((platform) => (
        <SocialRow key={platform} platform={platform} live={live}
          initial={initial[platform] ?? { url: "", visibility: "nobody" }} />
      ))}
    </div>
  );
}
