import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { BOARD_FORM } from "@/lib/board/kinds";
import { MAX_IMAGES, POSTS_PER_DAY, WANTED_MAX_IMAGES, isBoardKind, type PostKind } from "@/lib/posts/input";
import { createPost, type Posted, type PostValues } from "~/lib/posting";
import { colors, fonts } from "~/theme";
import { BackButton } from "./BackButton";
import { Button } from "./Button";
import { PhotoPicker } from "./PhotoPicker";
import { PostFields } from "./PostFields";
import { ErrorText } from "./TextField";

const HELD = "Posted. We're checking your photos first, so it shows once an admin clears them.";

/** What the website says once it's posted (§8 voice: "Posted. 2 more today."). */
function doneMessage(kind: PostKind, done: Posted): string {
  if (done.held) return HELD;
  if (kind === "wanted") return "Posted. Sellers who have it can message you.";
  if (isBoardKind(kind)) return BOARD_FORM[kind].done;
  return done.remaining > 0 ? `Posted. ${done.remaining} more today.` : "Posted. That's your last one for today.";
}

const REMAINING_LABEL = (kind: PostKind) =>
  kind === "wanted" ? "Requests remaining today" : isBoardKind(kind) ? "Board posts remaining today" : "Posts remaining today";

type Props = {
  title: string;
  kind: PostKind; campusId: string | null; remaining: number;
  /** The noticeboard's Lost | Found | Notice switch sits above the fields. */
  header?: React.ReactNode;
  /** Back is hidden on the Sell tab, which has nothing behind it. */
  back?: string;
};

/** The /create, /wanted/new and /board/new form: photos, the text fields, Post. */
export function PostForm({ title, kind, campusId, remaining, header, back }: Props) {
  const [values, setValues] = useState<PostValues>({ title: "", price: "", category: "", campusId: campusId ?? "", body: "" });
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Posted | null>(null);
  const board = isBoardKind(kind);
  const max = kind === "offer" ? MAX_IMAGES : WANTED_MAX_IMAGES;
  const ready = values.title.trim() !== "" && values.campusId !== "" && (board || values.category !== "") && (kind !== "offer" || photos.length > 0);

  async function post() {
    setBusy(true); setError(null);
    // Board posts have no price or category; the server sets them (posts_board_no_price).
    const sent = board ? { ...values, price: "", category: "Other" } : values;
    const res = await createPost(kind, sent, photos);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setDone(res.data);
  }

  const again = () => { setDone(null); setPhotos([]); setValues({ title: "", price: "", category: "", campusId: campusId ?? "", body: "" }); };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {back && <BackButton label={back} />}
          <Text style={styles.title} accessibilityRole="header">{title}</Text>
          {done ? (
            <View style={styles.form}>
              <Text style={styles.done}>{doneMessage(kind, done)}</Text>
              <View style={styles.row}>
                {!done.held && <Button label="View it" onPress={() => router.push({ pathname: "/posts/[id]", params: { id: done.id } })} style={styles.grow} />}
                {done.remaining > 0 && <Button label="Post something else" variant="outline" onPress={again} style={styles.grow} />}
              </View>
            </View>
          ) : (
            <View style={styles.form}>
              {header}
              <PhotoPicker photos={photos} max={max} onChange={setPhotos} error={photoError} onError={setPhotoError}
                hint={kind === "offer" ? `1 to ${MAX_IMAGES} photos. The first one is the cover.` : `Up to ${max}, if a picture helps.`} />
              <PostFields values={values} onChange={setValues} wanted={kind === "wanted"} board={board}
                titleLabel={board ? BOARD_FORM[kind].title : undefined} />
              {board && <Text style={styles.note}>{BOARD_FORM[kind].note}</Text>}
              <ErrorText>{error}</ErrorText>
              <Text style={styles.note}>{REMAINING_LABEL(kind)}: <Text style={styles.mono}>{remaining}</Text></Text>
              <Button label={busy ? "Posting" : "Post"} disabled={busy || !ready} onPress={post} />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** "You've posted 3 times today", the first-day wait, or "verify to sell": shown instead of the form. */
export function PostGate({ title, back, children }: { title: string; back?: string; children: React.ReactNode }) {
  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.content}>
        {back && <BackButton label={back} />}
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {children}
      </View>
    </SafeAreaView>
  );
}

export const LIMIT_COPY: Record<"offer" | "wanted" | "board", string> = {
  offer: `You've posted ${POSTS_PER_DAY} times in the last 24 hours. Try again tomorrow.`,
  wanted: `You've asked for ${POSTS_PER_DAY} things today. Try again tomorrow.`,
  board: `You've posted ${POSTS_PER_DAY} times on the board today. Try again tomorrow.`,
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, paddingBottom: 48, gap: 16 },
  form: { gap: 20 },
  title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.5, color: colors.ink },
  done: { fontFamily: fonts.sans, fontSize: 17, lineHeight: 24, color: colors.ink },
  row: { flexDirection: "row", gap: 10 },
  grow: { flex: 1 },
  note: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
  mono: { fontFamily: fonts.mono, color: colors.ink },
});
