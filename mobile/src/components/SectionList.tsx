import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { ApiResult } from "~/lib/api";
import type { FeedPage } from "~/lib/types";
import { usePages } from "~/lib/use-pages";
import { colors, fonts } from "~/theme";
import { BackButton } from "./BackButton";
import { Button } from "./Button";
import { CARD_INSET, PostCard } from "./PostCard";
import { Placeholder } from "./Placeholder";

type Props = {
  title: string; sub: string; action: { label: string; onPress: () => void };
  filters: React.ReactNode; listKey: string; load: () => Promise<ApiResult<FeedPage>>; empty: string;
};

/** Looking for and the noticeboard: their own sections, never in Home's feed (migrations 27, 31). */
export function SectionList({ title, sub, action, filters, listKey, load, empty }: Props) {
  const list = usePages(listKey, () => load());
  const header = (
    <View style={styles.header}>
      <BackButton label="Back home" />
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      <Text style={styles.note}>{sub}</Text>
      <Button label={action.label} onPress={action.onPress} />
      {filters}
    </View>
  );
  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <FlatList
        data={list.cards} keyExtractor={(c) => c.id}
        renderItem={({ item }) => <PostCard post={item} />}
        ListHeaderComponent={header}
        ListEmptyComponent={list.loading ? <Placeholder label={`Loading ${title}`} /> : list.error ? (
          <Pressable onPress={list.refresh} accessibilityRole="button"><Text style={styles.note}>{list.error} <Text style={styles.link}>Try again</Text></Text></Pressable>
        ) : <Text style={styles.note}>{empty}</Text>}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={colors.ink} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  list: { paddingHorizontal: CARD_INSET, paddingBottom: 32 },
  header: { gap: 14, paddingTop: 8, paddingBottom: 20 },
  title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.5, color: colors.ink },
  gap: { height: 20 },
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
  link: { color: colors.indigo, textDecorationLine: "underline" },
});
