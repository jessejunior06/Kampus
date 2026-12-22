import { useCallback, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { boardKindLabel, messageLabel } from "@/lib/board/kinds";
import { isBoardKind } from "@/lib/posts/input";
import { Avatar } from "~/components/Avatar";
import { BackButton } from "~/components/BackButton";
import { Comments } from "~/components/Comments";
import { EngagementBar } from "~/components/EngagementBar";
import { OwnerControls } from "~/components/OwnerControls";
import { PhotoCarousel } from "~/components/PhotoCarousel";
import { Placeholder } from "~/components/Placeholder";
import { PriceLine } from "~/components/PriceLine";
import { SafetyMenu } from "~/components/SafetyMenu";
import { SaleChip } from "~/components/SaleChip";
import { SectionHeader } from "~/components/SectionHeader";
import { loadPost } from "~/lib/browse";
import type { Comment, PostDetail } from "~/lib/types";
import { colors, fonts } from "~/theme";

const INSET = 16;

/** §9 /posts/[id]: every photo, the description, like and save, comments. */
export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<{ post: PostDetail; comments: Comment[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Loads again on return from editing, so the new text shows.
  useFocusEffect(useCallback(() => {
    void loadPost(id).then((res) => {
      if (res.ok) setData(res.data);
      else setError(res.status === 404 ? "This post isn't available. It may have been removed." : res.error);
    });
  }, [id]));

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <BackButton />
          {error ? <Text style={styles.note}>{error}</Text>
            : !data ? <Placeholder label="Loading post" shape="feed" />
            : <Post post={data.post} comments={data.comments} />}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Post({ post: initial, comments }: { post: PostDetail; comments: Comment[] }) {
  const [saleState, setSaleState] = useState(initial.saleState);
  // A fresh load (after editing) brings its own state.
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) { setSeen(initial); setSaleState(initial.saleState); }
  const post = { ...initial, saleState };
  const board = isBoardKind(post.kind) ? post.kind : null;
  const kindLabel = board ? boardKindLabel(board) : post.kind === "wanted" ? "Looking for" : null;
  const openSeller = () => router.push(post.mine ? "/profile" : { pathname: "/profile/[id]", params: { id: post.authorId } });
  return (
    <View style={styles.post}>
      <View style={styles.header}>
        <Pressable onPress={openSeller} style={styles.seller} accessibilityRole="link" accessibilityLabel={`${post.sellerName}'s profile`}>
          <Avatar name={post.sellerName} src={post.sellerAvatarUrl} />
          <View style={styles.who}>
            <Text style={styles.name} numberOfLines={1}>{post.sellerName}</Text>
            <Text style={styles.meta} numberOfLines={1}>{board ? post.campus : `${post.category} · ${post.campus}`}</Text>
          </View>
        </Pressable>
        <Text style={styles.time}>{post.postedAgo}{post.edited ? " · Edited" : ""}</Text>
        {!post.mine && (
          <SafetyMenu report={{ targetType: "post", targetId: post.id }}
            block={{ userId: post.authorId, name: post.sellerName }} onBlocked={() => router.replace("/home")} />
        )}
      </View>
      <PhotoCarousel urls={post.photos} title={post.title} inset={INSET} />
      <View style={styles.text}>
        {kindLabel && <Text style={styles.kind}>{kindLabel}</Text>}
        <Text style={styles.title} accessibilityRole="header">{post.title}</Text>
        <View style={styles.priceRow}>
          <PriceLine price={post.priceGhs} kind={post.kind} size="lg" />
          <SaleChip state={post.saleState} kind={post.kind} />
        </View>
        {post.body && <Text style={styles.body}>{post.body}</Text>}
      </View>
      {post.mine && <OwnerControls postId={post.id} kind={post.kind} state={saleState} onChange={setSaleState} />}
      <EngagementBar postId={post.id} liked={post.liked} likes={post.likes} saved={post.saved}
        messageLabel={post.mine || post.saleState === "sold" ? null : messageLabel(post.kind)} />
      <SectionHeader title="Comments" sub={comments.length === 1 ? "1 comment" : `${comments.length} comments`} />
      <Comments postId={post.id} initial={comments} />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: INSET, paddingBottom: 48, gap: 16 },
  post: { gap: 18 },
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  seller: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minWidth: 0 },
  who: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
  meta: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft },
  time: { fontFamily: fonts.mono, fontSize: 12, color: colors.inkSoft },
  text: { gap: 10 },
  kind: { fontFamily: fonts.sansMedium, fontSize: 12, letterSpacing: 1.2, textTransform: "uppercase", color: colors.inkSoft },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.5, color: colors.ink },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 23, color: colors.ink },
  note: { fontFamily: fonts.sans, fontSize: 15, color: colors.inkSoft },
});
