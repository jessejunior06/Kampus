import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { editLabel } from "@/lib/board/kinds";
import type { PostKind } from "@/lib/posts/input";
import { saleDoneMessage, saleOptions, type SaleState } from "@/lib/posts/sale";
import { setSaleState } from "~/lib/posting";
import { colors, fonts } from "~/theme";
import { Button } from "./Button";
import { SegmentedControl } from "./SegmentedControl";

type Props = { postId: string; kind: PostKind; state: SaleState; onChange: (state: SaleState) => void };

/** On your own post: For sale | Reserved | Sold (Still looking | Found…) and Edit (migration 24). */
export function OwnerControls({ postId, kind, state, onChange }: Props) {
  const options = saleOptions(kind);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const label = options.find((o) => o.value === state)?.label ?? options[0].label;

  async function change(next: string) {
    const value = options.find((o) => o.label === next)?.value;
    if (!value || value === state || busy) return;
    setBusy(true); setNote(null);
    const res = await setSaleState(postId, value);
    setBusy(false);
    if (!res.ok) return setNote(res.error);
    onChange(value);
    setNote(saleDoneMessage(value, kind));
  }

  return (
    <View style={styles.wrap}>
      <SegmentedControl options={options.map((o) => o.label)} value={label} onChange={(v) => void change(v)} />
      {note && <Text style={styles.note} accessibilityLiveRegion="polite">{note}</Text>}
      <Button label={editLabel(kind)} variant="outline"
        onPress={() => router.push({ pathname: "/posts/[id]/edit", params: { id: postId } })} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  note: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
});
