import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import type { PostCard } from "~/lib/types";
import { colors, fonts, radius } from "~/theme";
import { PriceLine } from "./PriceLine";
import { SaleChip } from "./SaleChip";

/** §9 Explore's compact card: thumbnail, title, price, seller name. Used in grids. */
export function PostTile({ post, showSeller = true }: { post: PostCard; showSeller?: boolean }) {
  return (
    <Pressable onPress={() => router.push({ pathname: "/posts/[id]", params: { id: post.id } })} style={styles.tile} accessibilityRole="link" accessibilityLabel={post.title}>
      <View style={styles.thumb}>
        {post.imageUrl && <Image source={post.imageUrl} style={styles.image} contentFit="cover" />}
      </View>
      <Text style={styles.title} numberOfLines={2}>{post.title}</Text>
      <View style={styles.row}>
        <PriceLine price={post.priceGhs} kind={post.kind} size="sm" />
        <SaleChip state={post.saleState} kind={post.kind} />
      </View>
      {showSeller && <Text style={styles.seller} numberOfLines={1}>{post.sellerName}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, gap: 6 },
  thumb: { aspectRatio: 1, borderRadius: radius.card, overflow: "hidden", borderWidth: 1, borderColor: colors.line, backgroundColor: colors.wash },
  image: { width: "100%", height: "100%" },
  title: { fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 19, color: colors.ink },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" },
  seller: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft },
});
