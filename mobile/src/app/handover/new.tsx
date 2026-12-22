import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { BackButton } from "~/components/BackButton";
import { Button } from "~/components/Button";
import { HandoverQr } from "~/components/HandoverQr";
import { Placeholder } from "~/components/Placeholder";
import { PriceTag } from "~/components/PriceTag";
import { loadHandoverTarget, type HandoverTarget } from "~/lib/handover";
import { colors, fonts, radius } from "~/theme";

/** §9 /handover/new?post=ID: the buyer confirms the seller and post, then shows the QR. */
export default function NewHandover() {
  const { post } = useLocalSearchParams<{ post: string }>();
  const [target, setTarget] = useState<HandoverTarget | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void loadHandoverTarget(post).then((res) => (res.ok ? setTarget(res.data) : setError(res.status === 404 ? "This post isn't available." : res.error)));
  }, [post]);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <BackButton label="Back" />
        <Text style={styles.title} accessibilityRole="header">Handover code</Text>
        {error ? <Text style={styles.note}>{error}</Text> : !target ? <Placeholder label="Loading" /> : (
          <>
            <View style={styles.card}>
              <View style={styles.grow}>
                <Text style={styles.name} numberOfLines={1}>{target.post.title}</Text>
                <Text style={styles.note}>Seller: {target.seller.name}</Text>
              </View>
              {target.post.priceGhs !== null && <PriceTag price={target.post.priceGhs} size="sm" />}
            </View>
            {target.mine ? (
              <View style={styles.block}>
                <Text style={styles.body}>This is your post. The buyer shows you their code, and you scan it.</Text>
                <Button label="Scan a code" onPress={() => router.replace("/handover/scan")} />
              </View>
            ) : !target.accepted ? (
              <View style={styles.block}>
                <Text style={styles.body}>
                  You can make a code once {target.seller.name} has accepted your message request about this post.
                </Text>
                <Button label="Message the seller" onPress={() => router.push({ pathname: "/chats/new", params: { post: target.post.id } })} />
              </View>
            ) : (
              <View style={styles.block}>
                <Text style={[styles.body, styles.center]}>Show this to the seller when you receive the item.</Text>
                <HandoverQr postId={target.post.id} />
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, paddingBottom: 40, gap: 16 },
  title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.5, color: colors.ink },
  card: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, padding: 14 },
  grow: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
  block: { gap: 16 },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 22, color: colors.ink },
  center: { textAlign: "center" },
  note: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
});
