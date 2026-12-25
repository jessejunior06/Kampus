import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { canReportIssue, receiptTime } from "@/lib/handover/input";
import { BackButton } from "~/components/BackButton";
import { Button } from "~/components/Button";
import { HandoverReviews } from "~/components/HandoverReviews";
import { Placeholder } from "~/components/Placeholder";
import { PriceTag } from "~/components/PriceTag";
import { ReportSheet } from "~/components/ReportSheet";
import { loadReceipt, type ReceiptBundle } from "~/lib/handover";
import { colors, fonts, radius } from "~/theme";

/** The receipt both people see once the seller confirms (§9). RLS limits it to them. */
export default function HandoverReceipt() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<ReceiptBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    void loadReceipt(id).then((res) => (res.ok ? setData(res.data) : setError(res.status === 404 ? "This receipt isn't available." : res.error)));
  }, [id]);
  useFocusEffect(load);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <BackButton label="Back" />
        {error ? <Text style={styles.note}>{error}</Text> : !data ? <Placeholder label="Loading receipt" /> : <Receipt data={data} onReviewed={load} />}
      </ScrollView>
    </SafeAreaView>
  );
}

function Receipt({ data, onReviewed }: { data: ReceiptBundle; onReviewed: () => void }) {
  const { receipt, reviews } = data;
  const { confirmedAt } = receipt;
  const [reporting, setReporting] = useState(false);
  const post = receipt.post;
  return (
    <View style={styles.stack}>
      <Text style={styles.title} accessibilityRole="header">{confirmedAt ? "Handover confirmed" : "Not confirmed yet"}</Text>
      <View style={styles.receipt}>
        {confirmedAt ? <Text style={styles.mono}>Confirmed at {receiptTime(confirmedAt)}</Text>
          : <Text style={styles.note}>The seller hasn&apos;t scanned this code.</Text>}
        <View style={[styles.line, styles.dashed]}>
          {post ? (
            <Pressable onPress={() => router.push({ pathname: "/posts/[id]", params: { id: post.id } })} style={styles.grow} accessibilityRole="link">
              <Text style={styles.link} numberOfLines={1}>{post.title}</Text>
            </Pressable>
          ) : <Text style={[styles.note, styles.grow]}>This post was removed.</Text>}
          {post?.priceGhs != null && <PriceTag price={post.priceGhs} size="sm" />}
        </View>
        <Text style={styles.body}>
          {receipt.role === "buyer" ? "Seller" : "Buyer"}:{" "}
          <Text style={styles.link} onPress={() => router.push({ pathname: "/profile/[id]", params: { id: receipt.other.id } })}>{receipt.other.name}</Text>
        </Text>
        <Text style={styles.small}>Receipt {receipt.id.slice(0, 8)}</Text>
      </View>
      {confirmedAt && data.revealOn && (
        <HandoverReviews handoverId={receipt.id} otherName={receipt.other.name} mine={reviews.mine} theirs={reviews.theirs}
          open={data.canReview} revealOn={data.revealOn} onSaved={onReviewed} />
      )}
      <Text style={styles.note}>SlydThru records that the item changed hands. It doesn&apos;t hold or refund money.</Text>
      {confirmedAt && canReportIssue(confirmedAt, new Date()) && (
        <View style={styles.stack}>
          <Text style={styles.note}>Something wrong with this handover? You can report it for 24 hours.</Text>
          <Button label="Report a problem" variant="outline" onPress={() => setReporting(true)} />
          <ReportSheet visible={reporting} onClose={() => setReporting(false)} targetType="user" targetId={receipt.other.id} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, paddingBottom: 40, gap: 16 },
  stack: { gap: 16 },
  title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.5, color: colors.ink },
  receipt: { gap: 14, borderWidth: 1, borderStyle: "dashed", borderColor: "rgba(28, 25, 23, 0.2)", borderRadius: radius.card, padding: 18 },
  line: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 14 },
  dashed: { borderTopWidth: 1, borderStyle: "dashed", borderColor: "rgba(28, 25, 23, 0.15)" },
  grow: { flex: 1, minWidth: 0 },
  mono: { fontFamily: fonts.mono, fontSize: 14, color: colors.ink },
  small: { fontFamily: fonts.mono, fontSize: 12, color: colors.inkSoft },
  body: { fontFamily: fonts.sans, fontSize: 15, color: colors.ink },
  link: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.indigo },
  note: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
});
