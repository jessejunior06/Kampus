import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { addPerson } from "~/lib/browse";
import { colors, fonts } from "~/theme";
import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { ErrorText } from "./TextField";

export type ListPerson = { id: string; username: string | null; displayName: string; detail: string | null; avatarUrl?: string };
type Done = Record<string, { conversationId: string | null }>;

/** A list on Add friends, each person with Add (or Add back); Message once you're friends. */
export function AddPeopleList({ title, actionLabel, people }: { title: string; actionLabel: "Add back" | "Add"; people: ListPerson[] }) {
  const [done, setDone] = useState<Done>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (people.length === 0) return null;

  async function add(id: string) {
    setBusy(id); setError(null);
    const res = await addPerson(id);
    setBusy(null);
    if (!res.ok) return setError(res.error);
    setDone((d) => ({ ...d, [id]: { conversationId: res.data.conversationId ?? null } }));
  }

  return (
    <View style={styles.section}>
      <Text style={styles.heading} accessibilityRole="header">{title}</Text>
      {people.map((p) => {
        const result = done[p.id];
        const chatId = result?.conversationId;
        return (
          <View key={p.id} style={styles.row}>
            <Pressable onPress={() => router.push({ pathname: "/profile/[id]", params: { id: p.id } })} style={styles.who}
              accessibilityRole="link" accessibilityLabel={`${p.displayName}'s profile`}>
              <Avatar name={p.displayName} src={p.avatarUrl} />
              <View style={styles.text}>
                <Text style={styles.name} numberOfLines={1}>{p.displayName}</Text>
                <Text style={styles.detail} numberOfLines={1}>
                  {p.username ? `@${p.username}` : "No username yet"}{p.detail ? ` · ${p.detail}` : ""}
                </Text>
              </View>
            </Pressable>
            {chatId ? <Button label="Message" onPress={() => router.push({ pathname: "/chats/[id]", params: { id: chatId } })} />
              : result ? <Text style={styles.detail}>{actionLabel === "Add back" ? "Friends" : "Added"}</Text>
              : <Button label={busy === p.id ? "Adding" : actionLabel} disabled={busy !== null} onPress={() => add(p.id)} />}
          </View>
        );
      })}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 4 },
  heading: { fontFamily: fonts.sansBold, fontSize: 17, color: colors.ink, marginBottom: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.line },
  who: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minWidth: 0 },
  text: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
  detail: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
});
