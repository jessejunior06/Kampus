import { useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { FEED_MODES, MODE_LABELS, type FeedMode } from "@/lib/feed/query";
import { Chip } from "~/components/Chip";
import { CARD_INSET, PostCard } from "~/components/PostCard";
import { Placeholder } from "~/components/Placeholder";
import { SearchBar } from "~/components/SearchBar";
import { SectionHeader } from "~/components/SectionHeader";
import { SegmentedControl } from "~/components/SegmentedControl";
import { HomeHeader } from "~/components/HomeHeader";
import { loadFeed } from "~/lib/browse";
import { usePages } from "~/lib/use-pages";
import { colors, fonts } from "~/theme";

const LABELS = FEED_MODES.map((m) => MODE_LABELS[m]);
const modeFor = (label: string): FeedMode => FEED_MODES.find((m) => MODE_LABELS[m] === label) ?? "fresh";

/** §9 Home: Fresh | Friends | Popular | Near me, 20 a page, pull to refresh. */
export default function Home() {
  const [mode, setMode] = useState<FeedMode>("fresh");
  const feed = usePages(mode, (offset) => loadFeed(mode, offset));
  const [atHandover, setAtHandover] = useState(false);

  const header = (
    <View style={styles.header}>
      <HomeHeader onHandover={setAtHandover} />
      <SegmentedControl options={LABELS} value={MODE_LABELS[mode]} onChange={(label) => setMode(modeFor(label))} />
      <SearchBar onSubmit={(q) => router.push({ pathname: "/explore", params: { q } })} />
      {/* Two small chips, so the feed stays the main thing (decided 2026-12-21). */}
      <View style={styles.chips}>
        <Chip label="Looking for" onPress={() => router.push("/wanted")} />
        <Chip label="Noticeboard" onPress={() => router.push("/board")} />
      </View>
      {atHandover && (
        <Pressable onPress={() => router.push("/handover/scan")} accessibilityRole="link">
          <Text style={styles.note}>★ At a handover? <Text style={styles.link}>Scan the buyer&apos;s code to confirm.</Text></Text>
        </Pressable>
      )}
      <SectionHeader title="New on campus" sub="posted in the last 3 days" />
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <FlatList
        data={feed.cards}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <PostCard post={item} />}
        ListHeaderComponent={header}
        ListEmptyComponent={feed.loading ? <Placeholder label="Loading posts" /> : <Empty mode={mode} error={feed.error} onRetry={feed.refresh} />}
        ListFooterComponent={feed.error && feed.cards.length > 0 ? <Text style={styles.note}>{feed.error}</Text> : undefined}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        contentContainerStyle={styles.list}
        onEndReached={feed.more}
        onEndReachedThreshold={0.6}
        refreshControl={<RefreshControl refreshing={feed.refreshing} onRefresh={feed.refresh} tintColor={colors.ink} />}
      />
    </SafeAreaView>
  );
}

function Empty({ mode, error, onRetry }: { mode: FeedMode; error: string | null; onRetry: () => void }) {
  if (error) {
    return (
      <Pressable onPress={onRetry} accessibilityRole="button">
        <Text style={styles.note}>{error} <Text style={styles.link}>Try again</Text></Text>
      </Pressable>
    );
  }
  // §9 empty states.
  if (mode === "friends") {
    return (
      <Pressable onPress={() => router.push("/add")} accessibilityRole="link">
        <Text style={styles.note}>No posts from people you&apos;ve added yet. <Text style={styles.link}>Find people to add →</Text></Text>
      </Pressable>
    );
  }
  return (
    <Pressable onPress={() => router.navigate("/sell")} accessibilityRole="link">
      <Text style={styles.note}>No posts yet. <Text style={styles.link}>Be the first to post. →</Text></Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  list: { paddingHorizontal: CARD_INSET, paddingBottom: 32 },
  header: { gap: 16, paddingTop: 8, paddingBottom: 20 },
  gap: { height: 20 },
  chips: { flexDirection: "row", gap: 8, marginTop: -6 },
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
  link: { color: colors.indigo, textDecorationLine: "underline" },
});
