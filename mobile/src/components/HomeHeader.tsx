import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Bell, Heart } from "lucide-react-native";
import { loadBell } from "~/lib/notifications";
import { colors, fonts, radius } from "~/theme";
import { Wordmark } from "./Screen";

/** §9 Home header: wordmark, the bell (unread count, max "9+") and saves. */
export function HomeHeader({ onHandover }: { onHandover: (at: boolean) => void }) {
  const [unread, setUnread] = useState(0);
  useFocusEffect(useCallback(() => {
    void loadBell().then((res) => {
      if (!res.ok) return;
      setUnread(res.data.unread);
      onHandover(res.data.atHandover);
    });
  }, [onHandover]));
  const badge = unread > 9 ? "9+" : unread > 0 ? String(unread) : null;
  return (
    <View style={styles.row}>
      <Wordmark />
      <View style={styles.icons}>
        <Pressable onPress={() => router.push("/notifications")} hitSlop={8} accessibilityRole="button"
          accessibilityLabel={badge ? `Notifications, ${badge} new` : "Notifications"}>
          <Bell size={24} color={colors.ink} strokeWidth={1.8} />
          {badge && <View style={styles.badge}><Text style={styles.badgeText}>{badge}</Text></View>}
        </Pressable>
        <Pressable onPress={() => router.navigate("/profile")} hitSlop={8} accessibilityRole="button" accessibilityLabel="Saved posts">
          <Heart size={24} color={colors.ink} strokeWidth={1.8} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  icons: { flexDirection: "row", gap: 18 },
  badge: {
    position: "absolute", top: -6, right: -10, minWidth: 18, height: 18, borderRadius: radius.pill,
    backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", paddingHorizontal: 5,
  },
  badgeText: { fontFamily: fonts.sansBold, fontSize: 10, color: colors.paper },
});
