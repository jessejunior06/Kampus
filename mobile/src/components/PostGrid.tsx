import { StyleSheet, Text, View } from "react-native";
import type { PostCard } from "~/lib/types";
import { colors, fonts } from "~/theme";
import { PostTile } from "./PostTile";

/** Two columns of PostTiles, for profiles and saved posts. */
export function PostGrid({ posts, empty, showSeller = false }: { posts: PostCard[]; empty: string; showSeller?: boolean }) {
  if (posts.length === 0) return <Text style={styles.empty}>{empty}</Text>;
  const rows: PostCard[][] = [];
  for (let i = 0; i < posts.length; i += 2) rows.push(posts.slice(i, i + 2));
  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row[0].id} style={styles.row}>
          {row.map((p) => <PostTile key={p.id} post={p} showSeller={showSeller} />)}
          {row.length === 1 && <View style={styles.spacer} />}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 20 },
  row: { flexDirection: "row", gap: 12 },
  spacer: { flex: 1 },
  empty: { fontFamily: fonts.sans, fontSize: 15, color: colors.inkSoft },
});
