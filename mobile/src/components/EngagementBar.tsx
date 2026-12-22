import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Bookmark, Heart } from "lucide-react-native";
import { useEngagement } from "~/lib/use-engagement";
import { colors, fonts } from "~/theme";

type Props = {
  postId: string; liked: boolean; likes: number; saved: boolean;
  /** "Message seller", "I have this"…: hidden on your own and sold posts. */
  messageLabel?: string | null;
};

/** §8 PostCard footer: like (accent fill when on) with its count, Message seller, save. */
export function EngagementBar({ postId, messageLabel = null, ...initial }: Props) {
  const e = useEngagement(postId, initial);
  return (
    <View style={styles.row}>
      <Pressable onPress={e.toggleLike} hitSlop={8} style={styles.action} accessibilityRole="button"
        accessibilityLabel={e.liked ? "Unlike" : "Like"} accessibilityState={{ selected: e.liked }}>
        <Heart size={22} color={e.liked ? colors.accent : colors.ink} fill={e.liked ? colors.accent : "transparent"}
          strokeWidth={e.liked ? 2.4 : 1.8} />
        <Text style={styles.count}>{e.likes}</Text>
      </Pressable>
      {messageLabel && (
        <Pressable onPress={() => router.push({ pathname: "/chats/new", params: { post: postId } })} style={styles.message}
          accessibilityRole="button">
          <Text style={styles.messageText}>{messageLabel}</Text>
        </Pressable>
      )}
      <Pressable onPress={e.toggleSave} hitSlop={8} style={[styles.action, styles.save]} accessibilityRole="button"
        accessibilityLabel={e.saved ? "Remove from saved" : "Save"} accessibilityState={{ selected: e.saved }}>
        <Bookmark size={22} color={colors.ink} fill={e.saved ? colors.ink : "transparent"} strokeWidth={e.saved ? 2.4 : 1.8} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  action: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingRight: 8 },
  save: { marginLeft: "auto" },
  count: { fontFamily: fonts.mono, fontSize: 13, color: colors.ink },
  message: { marginLeft: 8, minHeight: 36, borderRadius: 999, backgroundColor: colors.ink, paddingHorizontal: 16, justifyContent: "center" },
  messageText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.paper },
});
