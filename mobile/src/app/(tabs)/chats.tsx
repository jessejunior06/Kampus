import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { UserPlus } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChatRow } from "~/components/ChatRow";
import { Placeholder } from "~/components/Placeholder";
import { RequestCard } from "~/components/RequestCard";
import { SegmentedControl } from "~/components/SegmentedControl";
import { loadInbox, type Inbox } from "~/lib/chats";
import { colors, fonts, radius } from "~/theme";

type Tab = "Requests" | "Chats";

/** §9 /chats: Requests (pending) | Chats. Reloads each time the tab opens, and on pull. */
export default function Chats() {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [error, setError] = useState<string | null>(null);
  // As on the website: open on Requests when some are waiting.
  const [tab, setTab] = useState<Tab | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const res = await loadInbox();
    if (!res.ok) return setError(res.error);
    setInbox(res.data); setError(null);
    setTab((t) => t ?? (res.data.requests.length > 0 ? "Requests" : "Chats"));
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  const refresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };
  const removeRequest = (id: string) =>
    setInbox((i) => (i ? { ...i, requests: i.requests.filter((r) => r.id !== id) } : i));

  const requests = inbox?.requests ?? [];

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">Chats</Text>
        <AddFriendsIcon count={inbox?.addedYouCount ?? 0} />
      </View>
      <SegmentedControl options={["Requests", "Chats"] as const} value={tab ?? "Chats"} onChange={setTab} />
    </View>
  );
  const refreshControl = <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />;
  const empty = (text: string) => (
    <Text style={styles.note}>{error ?? (inbox ? text : "")}</Text>
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {!inbox && !error ? <View style={styles.pad}>{header}<Placeholder label="Loading chats" /></View>
        : tab === "Requests" ? (
          <FlatList data={requests} keyExtractor={(r) => r.id}
            renderItem={({ item }) => <RequestCard request={item} onDone={removeRequest} />}
            ItemSeparatorComponent={() => <View style={styles.gap} />}
            ListHeaderComponent={header} ListEmptyComponent={empty("No requests waiting. When a buyer messages you about a post, it shows up here.")}
            contentContainerStyle={styles.pad} refreshControl={refreshControl} />
        ) : (
          <FlatList data={inbox?.chats ?? []} keyExtractor={(c) => c.id}
            renderItem={({ item }) => <ChatRow chat={item} />}
            ListHeaderComponent={header} ListEmptyComponent={empty("No chats yet. Find something on the feed and message the seller.")}
            contentContainerStyle={styles.pad} refreshControl={refreshControl} />
        )}
    </SafeAreaView>
  );
}

/** §9: Add friends, with a badge counting people who added you and you haven't added back (max "9+"). */
function AddFriendsIcon({ count }: { count: number }) {
  const badge = count > 9 ? "9+" : count > 0 ? String(count) : null;
  return (
    <Pressable onPress={() => router.push("/add")} hitSlop={8} accessibilityRole="button"
      accessibilityLabel={badge ? `Add friends, ${badge} added you` : "Add friends"}>
      <UserPlus size={24} color={colors.ink} strokeWidth={1.8} />
      {badge && <View style={styles.badge}><Text style={styles.badgeText}>{badge}</Text></View>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  badge: {
    position: "absolute", top: -6, right: -10, minWidth: 18, height: 18, borderRadius: radius.pill,
    backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", paddingHorizontal: 5,
  },
  badgeText: { fontFamily: fonts.sansBold, fontSize: 10, color: colors.paper },
  safe: { flex: 1, backgroundColor: colors.paper },
  pad: { paddingHorizontal: 16, paddingBottom: 32 },
  header: { gap: 14, paddingTop: 8, paddingBottom: 12 },
  title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.5, color: colors.ink },
  gap: { height: 12 },
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
});
