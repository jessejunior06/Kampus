import { useEffect, useState } from "react";
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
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

  const submit = (value: string) => { setQ(value); if (value.startsWith("@")) setTab("People"); };
  const filters = { q, category, campus };
  const posts = usePages(JSON.stringify(filters), (offset) => loadExplore(filters, offset));

  const header = (
    <View style={styles.header}>
      <SearchBar value={text} onChangeText={setText} onSubmit={submit} />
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
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
});
