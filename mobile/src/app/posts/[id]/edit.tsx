import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { editLabel } from "@/lib/board/kinds";
import { isBoardKind, type PostKind } from "@/lib/posts/input";
import { BackButton } from "~/components/BackButton";
import { Button } from "~/components/Button";
import { Placeholder } from "~/components/Placeholder";
import { PostFields } from "~/components/PostFields";
import { ErrorText } from "~/components/TextField";
import { editPost, loadOwnPost, type PostValues } from "~/lib/posting";
import { colors, fonts } from "~/theme";

const NOT_FOUND = "This post isn't available. You can only edit your own posts.";

/** /posts/[id]/edit (migration 24): the /create fields without photos. Anyone but the author sees "not available". */
export default function EditPost() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [post, setPost] = useState<(PostValues & { kind: PostKind }) | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    void loadOwnPost(id).then((p) => (p ? setPost(p) : setMissing(true)));
  }, [id]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <BackButton label="Back to the post" />
          {missing ? <Text style={styles.note}>{NOT_FOUND}</Text>
            : !post ? <Placeholder label="Loading" />
            : <Form id={id} initial={post} />}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Form({ id, initial }: { id: string; initial: PostValues & { kind: PostKind } }) {
  const { kind, ...start } = initial;
  const [values, setValues] = useState<PostValues>(start);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const board = isBoardKind(kind);
  const ready = values.title.trim() !== "" && values.campusId !== "" && (board || values.category !== "");

  async function save() {
    setBusy(true); setError(null);
    const res = await editPost(id, board ? { ...values, price: "", category: "Other" } : values);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    router.back();
  }

  return (
    <View style={styles.form}>
      <Text style={styles.title} accessibilityRole="header">{editLabel(kind)}</Text>
      <Text style={styles.note}>Photos can&apos;t be changed. Edited posts show “Edited” next to the time.</Text>
      <PostFields values={values} onChange={setValues} wanted={kind === "wanted"} board={board} />
      <ErrorText>{error}</ErrorText>
      <Button label={busy ? "Saving" : "Save changes"} disabled={busy || !ready} onPress={save} />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, paddingBottom: 48, gap: 16 },
  form: { gap: 20 },
  title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.5, color: colors.ink },
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
});
