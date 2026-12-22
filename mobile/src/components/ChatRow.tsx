import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import type { ChatItem } from "~/lib/chats";
import { colors, fonts, radius } from "~/theme";
import { Avatar } from "./Avatar";

/** §9 Chats list: avatar, name, last message, time, unread badge (max "9+"). */
export function ChatRow({ chat }: { chat: ChatItem }) {
  return (
    <Pressable onPress={() => router.push({ pathname: "/chats/[id]", params: { id: chat.id } })} style={styles.row}
      accessibilityRole="link" accessibilityLabel={`Chat with ${chat.name}${chat.unread ? `, ${chat.unread} unread` : ""}`}>
      <Avatar name={chat.name} src={chat.avatarUrl} />
      <View style={styles.text}>
        <View style={styles.line}>
          <Text style={[styles.name, chat.unread && styles.bold]} numberOfLines={1}>{chat.name}</Text>
          <Text style={styles.time}>{chat.time}</Text>
        </View>
        {chat.about && <Text style={styles.about} numberOfLines={1}>About: {chat.about}</Text>}
        <View style={styles.line}>
          <Text style={[styles.snippet, chat.unread && styles.unreadText]} numberOfLines={1}>{chat.snippet}</Text>
          {chat.unread && <View style={styles.badge}><Text style={styles.badgeText}>{chat.unread}</Text></View>}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.line },
  text: { flex: 1, minWidth: 0, gap: 2 },
  line: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { flex: 1, fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
  bold: { fontFamily: fonts.sansBold },
  time: { fontFamily: fonts.mono, fontSize: 12, color: colors.inkSoft },
  about: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft },
  snippet: { flex: 1, fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft },
  unreadText: { color: colors.ink },
  badge: { minWidth: 20, height: 20, borderRadius: radius.pill, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  badgeText: { fontFamily: fonts.sansBold, fontSize: 11, color: colors.paper },
});
