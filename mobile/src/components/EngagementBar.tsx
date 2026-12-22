import { Pressable, StyleSheet, Text, View } from "react-native";
import { Bookmark, Heart } from "lucide-react-native";
import { useEngagement } from "~/lib/use-engagement";
import { colors, fonts } from "~/theme";

type Props = { postId: string; liked: boolean; likes: number; saved: boolean };

/** Like (accent fill when on) with its count, and save. Messaging comes with Chats. */
export function EngagementBar({ postId, ...initial }: Props) {
  const e = useEngagement(postId, initial);
  return (
    <View style={styles.row}>
      <Pressable onPress={e.toggleLike} hitSlop={8} style={styles.action} accessibilityRole="button"
        accessibilityLabel={e.liked ? "Unlike" : "Like"} accessibilityState={{ selected: e.liked }}>
        <Heart size={22} color={e.liked ? colors.accent : colors.ink} fill={e.liked ? colors.accent : "transparent"}
          strokeWidth={e.liked ? 2.4 : 1.8} />
        <Text style={styles.count}>{e.likes}</Text>
      </Pressable>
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
});
