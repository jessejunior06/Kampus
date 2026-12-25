import { useEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { peopleEmptyMessage } from "@/lib/explore/people";
import { emptyMessage } from "@/lib/explore/query";
import { alertFromSearch } from "@/lib/alerts/input";
import { CATEGORIES, type Category } from "@/lib/posts/input";
import { CampusPicker } from "~/components/CampusPicker";
import { Chip } from "~/components/Chip";
import { GetAlertsButton } from "~/components/GetAlertsButton";
import { PersonRow } from "~/components/PersonRow";
import { Placeholder } from "~/components/Placeholder";
import { PostTile } from "~/components/PostTile";
import { SearchBar } from "~/components/SearchBar";
import { SegmentedControl } from "~/components/SegmentedControl";
import { loadExplore, searchPeople } from "~/lib/browse";
import { clearRecent, loadRecent, rememberSearch } from "~/lib/local-store";
import type { Person } from "~/lib/types";
import { usePages } from "~/lib/use-pages";
import { colors, fonts } from "~/theme";

type Tab = "Posts" | "People";

/** §9 Explore: search, category chips, campus filter, Posts | People. "@" opens People. */
export default function Explore() {
  const params = useLocalSearchParams<{ q?: string; category?: string; campus?: string; tab?: string }>();
  const startCategory = (CATEGORIES as readonly string[]).includes(params.category ?? "") ? (params.category as Category) : null;
  const startTab: Tab = params.tab === "people" || params.q?.startsWith("@") ? "People" : "Posts";
  const [q, setQ] = useState(params.q ?? "");
  const [text, setText] = useState(params.q ?? "");
  const [category, setCategory] = useState<Category | null>(startCategory);
  const [campus, setCampus] = useState<string | null>(params.campus ?? null);
  const [tab, setTab] = useState<Tab>(startTab);

  // A search from Home, an alert or Add friends lands here with params: take them in once per new set.
  const paramKey = JSON.stringify(params);
  const [seenParams, setSeenParams] = useState(paramKey);
  if (paramKey !== seenParams) {
    setSeenParams(paramKey);
    setQ(params.q ?? ""); setText(params.q ?? "");
    setCategory(startCategory); setCampus(params.campus ?? null); setTab(startTab);
  }
  const alert = alertFromSearch({ q, category, campus });

  // Recent searches live on this phone only (lib/local-store), shown while nothing is searched.
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => { void loadRecent().then(setRecent); }, []);

  const submit = (value: string) => {
    setQ(value);
    if (value.startsWith("@")) setTab("People");
    if (value.trim()) void rememberSearch(value).then(setRecent);
  };
  const pickRecent = (value: string) => { setText(value); submit(value); };
  const forget = () => { setRecent([]); void clearRecent(); };
  const filters = { q, category, campus };
  const posts = usePages(JSON.stringify(filters), (offset) => loadExplore(filters, offset));

  const header = (
    <View style={styles.header}>
      <SearchBar value={text} onChangeText={setText} onSubmit={submit} />
      {!q && recent.length > 0 && <Recent items={recent} onPick={pickRecent} onClear={forget} />}
      <SegmentedControl options={["Posts", "People"] as const} value={tab} onChange={setTab} />
      {tab === "Posts" && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {CATEGORIES.map((c) => (
            <Chip key={c} label={c} active={category === c} onPress={() => setCategory(category === c ? null : c)} />
          ))}
          <CampusPicker value={campus} onChange={setCampus} />
        </ScrollView>
      )}
      {tab === "Posts" && alert && <GetAlertsButton key={JSON.stringify(alert)} alert={alert} />}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {tab === "People" ? <People q={q} header={header} /> : (
        <FlatList
          data={posts.cards} numColumns={2} keyExtractor={(c) => c.id}
          columnWrapperStyle={styles.row}
          renderItem={({ item }) => <PostTile post={item} />}
          ListHeaderComponent={header}
          ListEmptyComponent={posts.loading ? <Placeholder label="Loading results" shape="grid" />
            : <Text style={styles.note}>{posts.error ?? emptyMessage({ ...filters, offset: 0 })}</Text>}
          contentContainerStyle={styles.list}
          onEndReached={posts.more} onEndReachedThreshold={0.6}
          refreshControl={<RefreshControl refreshing={posts.refreshing} onRefresh={posts.refresh} tintColor={colors.ink} />}
        />
      )}
    </SafeAreaView>
  );
}

function Recent({ items, onPick, onClear }: { items: string[]; onPick: (q: string) => void; onClear: () => void }) {
  return (
    <View style={styles.recent}>
      <View style={styles.recentHead}>
        <Text style={styles.recentLabel}>Recent</Text>
        <Pressable onPress={onClear} accessibilityRole="button" accessibilityLabel="Clear recent searches" hitSlop={8}>
          <Text style={styles.clear}>Clear</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
        {items.map((s) => <Chip key={s} label={s} onPress={() => onPick(s)} />)}
      </ScrollView>
    </View>
  );
}

function People({ q, header }: { q: string; header: React.ReactElement }) {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const query = q.replace(/^@/, "").trim();

  useEffect(() => {
    let live = true;
    if (!query) return;
    void searchPeople(q).then((res) => {
      if (!live) return;
      if (res.ok) { setPeople(res.data.people); setError(null); } else setError(res.error);
    });
    return () => { live = false; };
  }, [q, query]);

  const empty = !query ? peopleEmptyMessage(q) : error ?? (people === null ? "Searching…" : peopleEmptyMessage(q));
  return (
    <FlatList
      data={query ? people ?? [] : []} keyExtractor={(p) => p.id}
      renderItem={({ item }) => <PersonRow person={item} />}
      ListHeaderComponent={header}
      ListEmptyComponent={<Text style={styles.note}>{empty}</Text>}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
    />
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  list: { paddingHorizontal: 16, paddingBottom: 32 },
  header: { gap: 14, paddingTop: 8, paddingBottom: 16 },
  chips: { gap: 8, paddingRight: 16 },
  row: { gap: 12, marginBottom: 20 },
  recent: { gap: 8 },
  recentHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  recentLabel: { fontFamily: fonts.sansMedium, fontSize: 13, letterSpacing: 1.3, textTransform: "uppercase", color: colors.inkSoft },
  clear: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
});
