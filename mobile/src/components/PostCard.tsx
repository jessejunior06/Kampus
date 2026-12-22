import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { messageLabel } from "@/lib/board/kinds";
import type { PostCard as Card } from "~/lib/types";
import { colors, fonts } from "~/theme";
import { Avatar } from "./Avatar";
import { EngagementBar } from "./EngagementBar";
import { PhotoCarousel } from "./PhotoCarousel";
import { PriceLine } from "./PriceLine";
import { SaleChip } from "./SaleChip";

export const CARD_INSET = 16;

/** §8 PostCard: seller header, square photos, display title, price, then like and save. */
export function PostCard({ post }: { post: Card }) {
  const photos = post.photos?.length ? post.photos : post.imageUrl ? [post.imageUrl] : [];
  const openPost = () => router.push({ pathname: "/posts/[id]", params: { id: post.id } });
  const openSeller = () => post.authorId && router.push(post.mine ? "/profile" : { pathname: "/profile/[id]", params: { id: post.authorId } });
  return (
    <View style={styles.card}>
      <Pressable onPress={openSeller} style={styles.header} accessibilityRole="link" accessibilityLabel={`${post.sellerName}'s profile`}>
        <Avatar name={post.sellerName} src={post.sellerAvatarUrl} />
        <View style={styles.who}>
          <Text style={styles.name} numberOfLines={1}>{post.sellerName}</Text>
          <Text style={styles.meta} numberOfLines={1}>{post.category} · {post.campus}</Text>
        </View>
        <Text style={styles.time}>{post.postedAgo}</Text>
      </Pressable>
      <Pressable onPress={openPost} accessibilityRole="link" accessibilityLabel={post.title}>
        <PhotoCarousel urls={photos} title={post.title} inset={CARD_INSET} />
        <View style={styles.text}>
          <Text style={styles.title} numberOfLines={2}>{post.title}</Text>
          <View style={styles.priceRow}>
            <PriceLine price={post.priceGhs} kind={post.kind} />
            <SaleChip state={post.saleState} kind={post.kind} />
          </View>
        </View>
      </Pressable>
      <EngagementBar postId={post.id} liked={post.liked} likes={post.likes} saved={post.saved}
        messageLabel={post.mine || post.saleState === "sold" ? null : messageLabel(post.kind ?? "offer")} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, paddingBottom: 8, borderBottomWidth: 1, borderColor: colors.line },
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  who: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
  meta: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft },
  time: { fontFamily: fonts.mono, fontSize: 12, color: colors.inkSoft },
  text: { gap: 8, paddingTop: 12 },
  title: { fontFamily: fonts.display, fontSize: 22, lineHeight: 26, letterSpacing: -0.3, color: colors.ink },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
});
