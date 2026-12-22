import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Settings } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ratingLabel } from "@/lib/reviews/input";
import { loadProfile } from "~/lib/browse";
import { supabase } from "~/lib/supabase";
import type { ProfileBundle } from "~/lib/types";
import { colors, fonts } from "~/theme";
import { AddButton } from "./AddButton";
import { BackButton } from "./BackButton";
import { Button } from "./Button";
import { Placeholder } from "./Placeholder";
import { PostGrid } from "./PostGrid";
import { ProfileHeader } from "./ProfileHeader";
import { Reviews } from "./Reviews";
import { SafetyMenu } from "./SafetyMenu";
import { SectionHeader } from "./SectionHeader";
import { SocialLinks } from "./SocialLinks";

type Fetched = { viewerId: string | null; data: ProfileBundle | null; error: string | null };

/** The signed-in viewer, and the profile asked for (or theirs). */
async function fetchProfile(userId?: string): Promise<Fetched> {
  const { data: { session } } = await supabase.auth.getSession();
  const viewerId = session?.user.id ?? null;
  const id = userId ?? viewerId;
  if (!id) return { viewerId, data: null, error: "Sign in first." };
  const res = await loadProfile(id);
  if (res.ok) return { viewerId, data: res.data, error: null };
  return { viewerId, data: null, error: res.status === 404 ? "This profile isn't available." : res.error };
}

const count = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

/** §9 /profile and /profile/[id]. Pass no id for your own. */
export function ProfileScreen({ userId }: { userId?: string }) {
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [data, setData] = useState<ProfileBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const apply = useCallback((result: Fetched) => {
    setViewerId(result.viewerId);
    if (result.data) { setData(result.data); setError(null); } else setError(result.error);
  }, []);

  // Reload on focus, so changes made in Settings show when you come back.
  useFocusEffect(useCallback(() => { void fetchProfile(userId).then(apply); }, [userId, apply]));
  const refresh = async () => { setRefreshing(true); apply(await fetchProfile(userId)); setRefreshing(false); };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />}>
        {userId && <BackButton />}
        {error ? <Text style={styles.note}>{error}</Text>
          : !data ? <Placeholder label="Loading profile" shape="grid" />
          : data.mine ? <Mine data={data} /> : <Theirs data={data} viewerId={viewerId} />}
      </ScrollView>
    </SafeAreaView>
  );
}

function Mine({ data }: { data: ProfileBundle }) {
  const { profile, posts, saved, reviews } = data;
  const tier0 = profile.tier === 0;
  const gear = (
    <Pressable onPress={() => router.push("/profile/settings")} hitSlop={10} accessibilityRole="button" accessibilityLabel="Settings">
      <Settings size={24} color={colors.ink} strokeWidth={1.8} />
    </Pressable>
  );
  return (
    <View style={styles.sections}>
      <View style={styles.section}>
        <ProfileHeader profile={profile} actions={gear} rating={ratingLabel(reviews.summary.count, reviews.summary.average)} />
        <Button label="Edit profile" variant="outline" onPress={() => router.push("/profile/edit")} />
      </View>
      <Reviews reviews={reviews.reviews} viewerId={profile.id} />
      <View style={styles.section}>
        <SectionHeader title="Your posts" sub={count(posts.length, "for sale", "for sale")} />
        <PostGrid posts={posts} empty={tier0 ? "To start selling, verify with your student ID." : "Nothing for sale yet."} />
        {posts.length === 0 && (
          <Button label={tier0 ? "Verify with your student ID" : "Sell something"} variant="outline" style={styles.start}
            onPress={() => (tier0 ? router.push("/verify") : router.navigate("/sell"))} />
        )}
      </View>
      <View style={styles.section}>
        <SectionHeader title="Saved" sub="posts you bookmarked" />
        <PostGrid posts={saved ?? []} empty="Nothing saved. Tap the bookmark on a post to keep it here." showSeller />
      </View>
    </View>
  );
}

function Theirs({ data, viewerId }: { data: ProfileBundle; viewerId: string | null }) {
  const { profile, posts, links, reviews, connection } = data;
  const menu = (
    <SafetyMenu report={{ targetType: "user", targetId: profile.id }}
      block={{ userId: profile.id, name: profile.name }} onBlocked={() => router.replace("/home")} />
  );
  return (
    <View style={styles.sections}>
      <View style={styles.section}>
        <ProfileHeader profile={profile} actions={menu} rating={ratingLabel(reviews.summary.count, reviews.summary.average)} />
        {connection && <AddButton person={{ id: profile.id, name: profile.name }} initial={connection} latestPostId={posts[0]?.id ?? null} />}
      </View>
      {links.length > 0 && (
        <View style={styles.section}>
          <SectionHeader title="Elsewhere" sub="links they chose to share with you" />
          <SocialLinks links={links} />
        </View>
      )}
      <Reviews reviews={reviews.reviews} viewerId={viewerId} />
      <View style={styles.section}>
        <SectionHeader title="For sale" sub={count(posts.length, "post", "posts")} />
        <PostGrid posts={posts} empty={`${profile.name} has nothing for sale right now.`} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 48, gap: 16 },
  sections: { gap: 32 },
  section: { gap: 16 },
  note: { fontFamily: fonts.sans, fontSize: 15, color: colors.inkSoft },
  start: { alignSelf: "flex-start" },
});
