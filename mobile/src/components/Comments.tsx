import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { addComment, deleteComment } from "~/lib/browse";
import type { Comment } from "~/lib/types";
import { colors, fonts, radius } from "~/theme";
import { Button } from "./Button";
import { SafetyMenu } from "./SafetyMenu";

// The website's limit (src/lib/posts/engagement.ts COMMENT_MAX); the server checks it again.
const COMMENT_MAX = 300;

/** Comments, oldest first, with a box to add yours. You can delete your own; report others'. */
export function Comments({ postId, initial }: { postId: string; initial: Comment[] }) {
  const [comments, setComments] = useState(initial);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    const text = body.trim();
    if (!text) return;
    setSending(true);
    const res = await addComment(postId, text);
    setSending(false);
    if (!res.ok) return setError(res.error);
    setComments((list) => [...list, res.data.comment]);
    setBody(""); setError(null);
  }

  function remove(comment: Comment) {
    Alert.alert("Delete this comment?", undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete", style: "destructive",
        onPress: async () => {
          const res = await deleteComment(comment.id);
          if (!res.ok) return Alert.alert(res.error);
          setComments((list) => list.filter((c) => c.id !== comment.id));
        },
      },
    ]);
  }

  return (
    <View style={styles.wrap}>
      {comments.length === 0 && <Text style={styles.note}>No comments yet. Ask the seller something.</Text>}
      {comments.map((c) => (
        <View key={c.id} style={styles.comment}>
          <View style={styles.meta}>
            <Text style={styles.name}>{c.authorName}</Text>
            <Text style={styles.time}>{c.postedAgo}</Text>
            <View style={styles.end}>
              {c.mine
                ? <Pressable onPress={() => remove(c)} hitSlop={8} accessibilityRole="button"><Text style={styles.delete}>Delete</Text></Pressable>
                : <SafetyMenu report={{ targetType: "comment", targetId: c.id }} />}
            </View>
          </View>
          <Text style={styles.body}>{c.body}</Text>
        </View>
      ))}
      <TextInput
        value={body} onChangeText={setBody} placeholder="Add a comment" placeholderTextColor={colors.inkSoft}
        multiline maxLength={COMMENT_MAX} style={styles.input} accessibilityLabel="Add a comment"
      />
      <View style={styles.sendRow}>
        <Text style={styles.count}>{body.length}/{COMMENT_MAX}</Text>
        <Button label={sending ? "Posting" : "Post comment"} disabled={sending || body.trim() === ""} onPress={send} />
      </View>
      {error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  comment: { gap: 4, paddingBottom: 12, borderBottomWidth: 1, borderColor: colors.line },
  meta: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  time: { fontFamily: fonts.mono, fontSize: 12, color: colors.inkSoft },
  end: { marginLeft: "auto" },
  delete: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft, textDecorationLine: "underline" },
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.ink },
  note: { fontFamily: fonts.sans, fontSize: 15, color: colors.inkSoft },
  input: {
    minHeight: 80, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, padding: 12,
    fontFamily: fonts.sans, fontSize: 16, color: colors.ink, textAlignVertical: "top",
  },
  sendRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  count: { fontFamily: fonts.mono, fontSize: 12, color: colors.inkSoft },
  error: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
});
