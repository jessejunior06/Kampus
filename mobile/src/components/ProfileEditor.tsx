import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { AVATAR_EDGE } from "@/lib/profile/avatar";
import { BIO_MAX } from "@/lib/profile/bio";
import { normalizeSocial, PLATFORM_LABEL, PLATFORMS, VISIBILITIES, VISIBILITY_LABEL, type Platform, type Visibility } from "@/lib/profile/socials";
import { pickPhoto } from "~/lib/photo";
import { changeAvatar, removeAvatar, saveBio, saveSocial } from "~/lib/profile-edit";
import type { SocialLink } from "~/lib/types";
import { colors, fonts } from "~/theme";
import { Button } from "./Button";
import { Chip } from "./Chip";
import { ErrorText, TextField } from "./TextField";

type Note = { text: string; error: boolean } | null;
const NoteText = ({ note }: { note: Note }) =>
  note ? (note.error ? <ErrorText>{note.text}</ErrorText> : <Text style={styles.note}>{note.text}</Text>) : null;

/** §9 /profile photo: Add / Change / Remove (migration 23). Re-encoded to 512px here; scanned on the server. */
export function AvatarEditor({ hasPhoto, onChange }: { hasPhoto: boolean; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);

  async function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    setBusy(true); setNote(null);
    const res = await action();
    setBusy(false);
    if (!res.ok) return setNote({ text: res.error ?? "Couldn't save that.", error: true });
    onChange();
  }

  async function change() {
    const picked = await pickPhoto("library", AVATAR_EDGE);
    if (!picked) return;
    if ("error" in picked) return setNote({ text: picked.error, error: true });
    await run(() => changeAvatar(picked.uri));
  }

  return (
    <View style={styles.group}>
      <View style={styles.row}>
        <Button label={busy ? "Saving" : hasPhoto ? "Change photo" : "Add photo"} variant="outline" disabled={busy} onPress={change} />
        {hasPhoto && <Button label="Remove photo" variant="ghost" disabled={busy} onPress={() => run(removeAvatar)} />}
      </View>
      <NoteText note={note} />
    </View>
  );
}

/** §9 bio: no links or phone numbers (checked on the server). */
export function BioEditor({ initial, onChange }: { initial: string | null; onChange: () => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(initial ?? "");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);

  async function save() {
    setBusy(true); setNote(null);
    const res = await saveBio(draft.trim());
    setBusy(false);
    if (!res.ok) return setNote({ text: res.error, error: true });
    setEditing(false);
    setNote({ text: res.data.bio ? "Saved." : "Bio removed.", error: false });
    onChange();
  }

  if (!editing) {
    return (
      <View style={styles.group}>
        {!initial && <Text style={styles.note}>No bio yet. Say what you study or sell.</Text>}
        <Button label={initial ? "Edit bio" : "Add a bio"} variant="outline" style={styles.start}
          onPress={() => { setDraft(initial ?? ""); setNote(null); setEditing(true); }} />
        <NoteText note={note} />
      </View>
    );
  }
  return (
    <View style={styles.group}>
      <TextField label="Bio" value={draft} onChangeText={setDraft} maxLength={BIO_MAX} multiline autoFocus
        placeholder="Level 300 CS. Thrift and braids on weekends."
        hint={`${draft.length}/${BIO_MAX}. No links or phone numbers. Add those as social links below.`} />
      <NoteText note={note} />
      <View style={styles.row}>
        <Button label={busy ? "Saving" : "Save bio"} disabled={busy} onPress={save} />
        <Button label="Cancel" variant="ghost" disabled={busy} onPress={() => setEditing(false)} />
      </View>
    </View>
  );
}

const PLACEHOLDER: Record<Platform, string> = {
  whatsapp: "https://wa.me/233…", instagram: "@username or link", snapchat: "username or link", tiktok: "@username or link", x: "@username or link",
};

/** §9 social links: 5 rows, each with who can see it. Default Nobody. */
export function SocialLinksEditor({ links }: { links: SocialLink[] }) {
  return (
    <View style={styles.section}>
      {PLATFORMS.map((p) => {
        const link = links.find((l) => l.platform === p);
        return <SocialRow key={p} platform={p} url={link?.url ?? ""} visibility={(link?.visibility as Visibility | undefined) ?? "nobody"} />;
      })}
    </View>
  );
}

function SocialRow({ platform, url, visibility }: { platform: Platform; url: string; visibility: Visibility }) {
  const [value, setValue] = useState({ url, visibility });
  const [saved, setSaved] = useState({ url, visibility });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const dirty = value.url !== saved.url || value.visibility !== saved.visibility;

  async function save() {
    const checked = normalizeSocial(platform, value.url);
    if (!checked.ok) return setNote({ text: checked.error, error: true });
    setBusy(true); setNote(null);
    const res = await saveSocial(platform, value.url, value.visibility);
    setBusy(false);
    if (!res.ok) return setNote({ text: res.error, error: true });
    const next = { url: res.data.url ?? "", visibility: value.visibility };
    setValue(next); setSaved(next);
    setNote({ text: res.data.url ? "Saved." : "Removed.", error: false });
  }

  return (
    <View style={styles.group}>
      <TextField label={PLATFORM_LABEL[platform]} value={value.url} placeholder={PLACEHOLDER[platform]} maxLength={220}
        onChangeText={(t) => setValue((v) => ({ ...v, url: t }))} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={`Who sees your ${PLATFORM_LABEL[platform]}`}>
        {VISIBILITIES.map((v) => (
          <Chip key={v} label={VISIBILITY_LABEL[v]} active={value.visibility === v} tone="choice"
            onPress={() => setValue((s) => ({ ...s, visibility: v }))} />
        ))}
      </View>
      <NoteText note={note} />
      {dirty && <Button label={busy ? "Saving" : "Save"} disabled={busy} style={styles.start} onPress={save} />}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 18 },
  group: { gap: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  start: { alignSelf: "flex-start" },
  note: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
});
