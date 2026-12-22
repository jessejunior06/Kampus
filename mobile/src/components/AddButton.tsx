import { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { addLabel, connectionKind, connectionNote, removeQuestion, type Connection } from "@/lib/people/connection";
import { addPerson, removePerson } from "~/lib/browse";
import { colors, fonts } from "~/theme";
import { Button } from "./Button";

/** Add / Add back / Added / Friends (migration 21). Tapping Added or Friends removes, after a confirm. */
type Props = { person: { id: string; name: string }; initial: Connection; /** Their newest post, for a message request. */ latestPostId: string | null };

export function AddButton({ person, initial, latestPostId }: Props) {
  const [conn, setConn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const kind = connectionKind(conn);
  const note = connectionNote(kind, person.name);

  async function add() {
    setBusy(true);
    const res = await addPerson(person.id);
    setBusy(false);
    if (!res.ok) return Alert.alert(res.error);
    setConn({ iAdded: true, theyAdded: res.data.status === "friends", conversationId: res.data.conversationId ?? null });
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
          setConn({ ...conn, iAdded: false, conversationId: null });
        },
      },
    ]);
  }

  const added = kind === "added" || kind === "friends";
  const chatId = kind === "friends" ? conn.conversationId : null;
  const message = chatId
    ? () => router.push({ pathname: "/chats/[id]", params: { id: chatId } })
    : latestPostId ? () => router.push({ pathname: "/chats/new", params: { post: latestPostId } }) : null;
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Button label={addLabel(kind)} variant={added ? "outline" : "primary"} disabled={busy} onPress={added ? remove : add} style={styles.grow} />
        {message && <Button label="Message" variant={chatId ? "primary" : "outline"} onPress={message} style={styles.grow} />}
      </View>
      {note && <Text style={styles.note}>{note}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: "row", gap: 10 },
  grow: { flex: 1 },
  note: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
});
