import { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { addLabel, connectionKind, connectionNote, removeQuestion, type Connection } from "@/lib/people/connection";
import { addPerson, removePerson } from "~/lib/browse";
import { colors, fonts } from "~/theme";
import { Button } from "./Button";

/** Add / Add back / Added / Friends (migration 21). Tapping Added or Friends removes, after a confirm. */
export function AddButton({ person, initial }: { person: { id: string; name: string }; initial: Connection }) {
  const [conn, setConn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const kind = connectionKind(conn);
  const note = connectionNote(kind, person.name);

  async function add() {
    setBusy(true);
    const res = await addPerson(person.id);
    setBusy(false);
    if (!res.ok) return Alert.alert(res.error);
    setConn({ ...conn, iAdded: true, conversationId: res.data.conversationId ?? conn.conversationId });
  }

  function remove() {
    Alert.alert(removeQuestion(kind, person.name), undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove", style: "destructive",
        onPress: async () => {
          setBusy(true);
          const res = await removePerson(person.id);
          setBusy(false);
          if (!res.ok) return Alert.alert(res.error);
          setConn({ ...conn, iAdded: false });
        },
      },
    ]);
  }

  const added = kind === "added" || kind === "friends";
  return (
    <View style={styles.wrap}>
      <Button label={addLabel(kind)} variant={added ? "outline" : "primary"} disabled={busy} onPress={added ? remove : add} />
      {note && <Text style={styles.note}>{note}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  note: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
});
