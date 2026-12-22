import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { AddPeopleList, type ListPerson } from "~/components/AddPeopleList";
import { BackButton } from "~/components/BackButton";
import { Placeholder } from "~/components/Placeholder";
import { SearchBar } from "~/components/SearchBar";
import { api } from "~/lib/api";
import { colors, fonts } from "~/theme";

type Lists = { addedYou: ListPerson[]; suggestions: ListPerson[] };

/** §9 /add: search, people who added you, people you may know (§5 Part 2, migration 22). */
export default function AddFriends() {
  const [lists, setLists] = useState<Lists | null>(null);
  const [error, setError] = useState<string | null>(null);
  useFocusEffect(useCallback(() => {
    void api<Lists>("/api/people/suggestions").then((res) => (res.ok ? setLists(res.data) : setError(res.error)));
  }, []));

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <BackButton label="Back to chats" />
        <Text style={styles.title} accessibilityRole="header">Add friends</Text>
        <SearchBar scan={false} placeholder="Search by @username or name"
          onSubmit={(q) => router.navigate({ pathname: "/explore", params: { q, tab: "people" } })} />
        {error ? <Text style={styles.note}>{error}</Text> : !lists ? <Placeholder label="Loading people" /> : (
          <View style={styles.lists}>
            <AddPeopleList title="Added you" actionLabel="Add back" people={lists.addedYou} />
            <AddPeopleList title="People you may know" actionLabel="Add" people={lists.suggestions} />
            {lists.addedYou.length === 0 && lists.suggestions.length === 0 && (
              <Text style={styles.note}>No one to suggest yet. Search for friends by username above.</Text>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40, gap: 16 },
  title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.5, color: colors.ink },
  lists: { gap: 24 },
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
});
