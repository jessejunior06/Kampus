import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { RATINGS, REVIEW_BODY_MAX, stars } from "@/lib/reviews/input";
import { sendReview } from "~/lib/handover";
import type { Review } from "~/lib/types";
import { colors, fonts, radius } from "~/theme";
import { Button } from "./Button";
import { SafetyMenu } from "./SafetyMenu";
import { ErrorText } from "./TextField";

type Props = {
  handoverId: string; otherName: string; mine: Review | null; theirs: Review | null;
  open: boolean; revealOn: string; onSaved: () => void;
};

function Item({ review }: { review: Review }) {
  return (
    <View style={styles.item}>
      <Text style={styles.stars} accessibilityLabel={`${review.rating} out of 5`}>{stars(review.rating)}</Text>
      {review.body && <Text style={styles.body}>{review.body}</Text>}
    </View>
  );
}

/** The receipt's reviews (migration 28): the form, or yours and theirs once revealed. Blind until both are in. */
export function HandoverReviews({ handoverId, otherName, mine, theirs, open, revealOn, onSaved }: Props) {
  if (!mine && !theirs && !open) return null;
  return (
    <View style={styles.wrap}>
      <Text style={styles.title} accessibilityRole="header">Reviews</Text>
      {mine ? (
        <View style={styles.part}><Text style={styles.label}>YOUR REVIEW</Text><Item review={mine} /></View>
      ) : open ? (
        <ReviewForm handoverId={handoverId} otherName={otherName} revealOn={revealOn} onSaved={onSaved} />
      ) : (
        <Text style={styles.note}>Reviews closed 14 days after the handover.</Text>
      )}
      <View style={[styles.part, styles.divider]}>
        <Text style={styles.label}>{otherName.toUpperCase()}&apos;S REVIEW</Text>
        {theirs ? (
          <View style={styles.row}><Item review={theirs} /><SafetyMenu report={{ targetType: "review", targetId: theirs.id }} /></View>
        ) : (
          <Text style={styles.note}>
            {mine
              ? open ? `Shows once ${otherName} writes one, or on ${revealOn}.` : `${otherName} didn't write one.`
              : open ? `Write yours to see theirs. Both show on ${revealOn} at the latest.` : `${otherName} didn't write one.`}
          </Text>
        )}
      </View>
    </View>
  );
}

function ReviewForm({ handoverId, otherName, revealOn, onSaved }: { handoverId: string; otherName: string; revealOn: string; onSaved: () => void }) {
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true); setError(null);
    const res = await sendReview(handoverId, rating, body.trim());
    setBusy(false);
    if (!res.ok) return setError(res.error);
    onSaved();
  }

  return (
    <View style={styles.part}>
      <Text style={styles.body}>How was it with {otherName}?</Text>
      <View style={styles.starRow} accessibilityRole="radiogroup" accessibilityLabel="Rating">
        {RATINGS.map((n) => (
          <Pressable key={n} onPress={() => setRating(n)} style={[styles.star, n <= rating && styles.starOn]}
            accessibilityRole="radio" accessibilityState={{ checked: rating === n }} accessibilityLabel={`${n} ${n === 1 ? "star" : "stars"}`}>
            <Text style={[styles.starText, n <= rating && styles.starTextOn]}>★</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.labelRow}>
        <Text style={styles.small}>One line (optional)</Text>
        <Text style={styles.count}>{body.length}/{REVIEW_BODY_MAX}</Text>
      </View>
      <TextInput value={body} onChangeText={setBody} maxLength={REVIEW_BODY_MAX} placeholder="On time, item as described."
        placeholderTextColor={colors.inkSoft} style={styles.input} accessibilityLabel="One line (optional)" />
      <ErrorText>{error}</ErrorText>
      <Text style={styles.small}>
        {otherName} sees your review once they&apos;ve written theirs, or on {revealOn}. You can&apos;t change it later.
      </Text>
      <Button label={busy ? "Saving" : "Post review"} disabled={busy || rating === 0} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, padding: 18 },
  title: { fontFamily: fonts.display, fontSize: 22, letterSpacing: -0.3, color: colors.ink },
  part: { gap: 8 },
  divider: { borderTopWidth: 1, borderStyle: "dashed", borderColor: "rgba(28, 25, 23, 0.15)", paddingTop: 14 },
  label: { fontFamily: fonts.sansMedium, fontSize: 12, letterSpacing: 1.2, color: colors.inkSoft },
  row: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
  item: { flex: 1, gap: 4 },
  stars: { fontFamily: fonts.mono, fontSize: 14, letterSpacing: 1.4, color: colors.ink },
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.ink },
  note: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
  starRow: { flexDirection: "row", gap: 6 },
  star: { width: 44, height: 44, borderRadius: radius.sm, borderWidth: 1, borderColor: "rgba(28, 25, 23, 0.15)", alignItems: "center", justifyContent: "center" },
  starOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  starText: { fontSize: 20, color: colors.inkSoft },
  starTextOn: { color: colors.paper },
  labelRow: { flexDirection: "row", justifyContent: "space-between" },
  small: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: colors.inkSoft },
  count: { fontFamily: fonts.mono, fontSize: 12, color: colors.inkSoft },
  input: { minHeight: 44, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, paddingHorizontal: 12, fontFamily: fonts.sans, fontSize: 15, color: colors.ink },
});
