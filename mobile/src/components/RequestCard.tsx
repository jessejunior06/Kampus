import { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { acceptRequest, declineRequest, type RequestItem } from "~/lib/chats";
import { colors, fonts, radius } from "~/theme";
import { Avatar } from "./Avatar";
import { Button } from "./Button";

/** §8 RequestCard, inline: who, campus · member since, "About: …", their note, Accept / Decline. */
export function RequestCard({ request, onDone }: { request: RequestItem; onDone: (id: string) => void }) {
  const [busy, setBusy] = useState(false);

  async function accept() {
    setBusy(true);
    const res = await acceptRequest(request.id);
    setBusy(false);
    if (!res.ok) return Alert.alert(res.error);
    onDone(request.id);
    router.push({ pathname: "/chats/[id]", params: { id: res.data.conversationId } });
  }

  async function decline() {
    setBusy(true);
    const res = await declineRequest(request.id);
    setBusy(false);
    if (!res.ok) return Alert.alert(res.error);
    onDone(request.id);
  }

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Avatar name={request.name} src={request.avatarUrl} />
        <View style={styles.who}>
          <Text style={styles.name} numberOfLines={1}>{request.name}</Text>
          <Text style={styles.meta} numberOfLines={1}>{request.campus}{request.memberSince ? ` · member since ${request.memberSince}` : ""}</Text>
        </View>
      </View>
      <Text style={styles.about} numberOfLines={1}>About: {request.about}</Text>
      {request.preview && <Text style={styles.preview}>{request.preview}</Text>}
      <View style={styles.buttons}>
        <Button label="Accept" disabled={busy} onPress={accept} style={styles.button} />
        <Button label="Decline" variant="outline" disabled={busy} onPress={decline} style={styles.button} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, padding: 14 },
  top: { flexDirection: "row", alignItems: "center", gap: 10 },
  who: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
  meta: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
  about: {
    alignSelf: "flex-start", fontFamily: fonts.sans, fontSize: 13, color: colors.ink,
    borderWidth: 1, borderColor: "rgba(232, 93, 63, 0.5)", borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 2,
  },
  preview: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.ink },
  buttons: { flexDirection: "row", gap: 10 },
  button: { flex: 1, minHeight: 40 },
});
