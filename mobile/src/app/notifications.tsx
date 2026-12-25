import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "~/components/Avatar";
import { BackButton } from "~/components/BackButton";
import { Placeholder } from "~/components/Placeholder";
import { openHref } from "~/lib/links";
import { loadNotifications, type NotificationItem } from "~/lib/notifications";
import { colors, fonts } from "~/theme";

/** §9 /notifications: likes, comments, adds, accepted requests, handovers and notices from SlydThru. */
export default function Notifications() {
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    const res = await loadNotifications();
    if (res.ok) { setItems(res.data.items); setError(null); } else setError(res.error);
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  const refresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const header = (
    <View style={styles.header}>
      <BackButton label="Back to the feed" />
      <Text style={styles.title} accessibilityRole="header">Notifications</Text>
    </View>
  );
  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <FlatList
        data={items ?? []} keyExtractor={(n) => n.id} ListHeaderComponent={header}
        renderItem={({ item }) => <Row item={item} />}
        ListEmptyComponent={!items && !error ? <Placeholder label="Loading notifications" />
          : <Text style={styles.note}>{error ?? "Nothing yet. Likes, comments and adds show up here."}</Text>}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />}
      />
    </SafeAreaView>
  );
}

function Row({ item }: { item: NotificationItem }) {
  return (
    <Pressable onPress={() => openHref(item.href)} style={styles.row} accessibilityRole="link"
      accessibilityLabel={`${item.unread ? "Unread. " : ""}${item.text}`}>
      {item.actorName ? <Avatar name={item.actorName} src={item.avatarUrl} />
        : <View style={styles.mark}><Text style={styles.markText}>K</Text></View>}
      <View style={styles.text}>
        <Text style={[styles.line, item.unread && styles.bold]}>{item.text}</Text>
        <Text style={styles.time}>{item.time}</Text>
      </View>
      {item.unread && <View style={styles.dot} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  list: { paddingHorizontal: 16, paddingBottom: 32 },
  header: { gap: 14, paddingTop: 8, paddingBottom: 8 },
  title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.5, color: colors.ink },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.line },
  mark: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.ink, alignItems: "center", justifyContent: "center" },
  markText: { fontFamily: fonts.display, fontSize: 14, color: colors.paper },
  text: { flex: 1, minWidth: 0, gap: 2 },
  line: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.ink },
  bold: { fontFamily: fonts.sansMedium },
  time: { fontFamily: fonts.mono, fontSize: 12, color: colors.inkSoft },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent, marginTop: 8 },
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
});
