import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { closedMessage } from "@/lib/board/kinds";
import { NOTE_MAX } from "@/lib/messages/input";
import { Avatar } from "~/components/Avatar";
import { BackButton } from "~/components/BackButton";
import { Button } from "~/components/Button";
import { Placeholder } from "~/components/Placeholder";
import { PriceTag } from "~/components/PriceTag";
import { Chip } from "~/components/Chip";
import { loadRequestTarget, sendRequest, type RequestTarget } from "~/lib/chats";
import { tap } from "~/lib/haptics";
import { REQUEST_STARTERS, applyStarter } from "~/lib/starters";
import { colors, fonts, radius } from "~/theme";

const SENT_COPY = "Request sent. They'll see it in their Requests.";

/** §9 /chats/new?post=ID: send a message request about a post, with an optional note. */
export default function NewRequest() {
  const { post } = useLocalSearchParams<{ post: string }>();
  const [data, setData] = useState<{ target: RequestTarget; cooldown: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void loadRequestTarget(post).then((res) => (res.ok ? setData(res.data) : setError(res.error)));
  }, [post]);

  // Already accepted: go straight to the chat.
  const chatId = data?.target.existing?.conversationId;
  if (chatId) return <Redirect href={{ pathname: "/chats/[id]", params: { id: chatId } }} />;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <BackButton label="Back to the post" />
          {error ? <Text style={styles.note}>{error}</Text>
            : !data ? <Placeholder label="Loading" shape="page" />
            : <Form target={data.target} cooldown={data.cooldown} />}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Form({ target, cooldown }: { target: RequestTarget; cooldown: string | null }) {
  const { post, seller, mine, sold, kind, existing } = target;
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(existing?.status === "pending");
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    const res = await sendRequest(post.id, note.trim());
    setBusy(false);
    if (!res.ok) return setError(res.error);
    tap();
    setSent(true); setError(null);
  }

  let state: React.ReactNode = null;
  if (mine) state = <Text style={styles.note}>This is your post. Buyers message you from here.</Text>;
  else if (sold && !existing) state = <Text style={styles.note}>{kind === "offer" ? "This has been sold. Search for something similar on Explore." : closedMessage(kind)}</Text>;
  else if (sent) state = <Text style={styles.strong}>{SENT_COPY}</Text>;
  else if (existing) state = <Text style={styles.note}>{seller.name} didn&apos;t accept this request.</Text>;

  return (
    <View style={styles.form}>
      <View style={styles.seller}>
        <Avatar name={seller.name} src={seller.avatarUrl} />
        <View>
          <Text style={styles.name}>{seller.name}</Text>
          <Text style={styles.note}>{seller.campus} · member since {seller.memberSince}</Text>
        </View>
      </View>
      <Pressable onPress={() => router.push({ pathname: "/posts/[id]", params: { id: post.id } })} style={styles.post} accessibilityRole="link">
        {post.imageUrl ? <Image source={post.imageUrl} style={styles.thumb} contentFit="cover" /> : <View style={[styles.thumb, styles.blank]} />}
        <View style={styles.postText}>
          <Text style={styles.title} numberOfLines={2}>{post.title}</Text>
          {post.priceGhs !== null && <PriceTag price={post.priceGhs} size="sm" />}
        </View>
      </Pressable>
      {cooldown && !mine && !existing && <Text style={styles.note}>{cooldown}</Text>}
      {state ?? (
        <View style={styles.form}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Why are you reaching out?</Text>
            <Text style={styles.count}>{note.length}/{NOTE_MAX}</Text>
          </View>
          <TextInput value={note} onChangeText={setNote} maxLength={NOTE_MAX} multiline placeholder="Optional"
            placeholderTextColor={colors.inkSoft} editable={!cooldown} style={styles.input} accessibilityLabel="Why are you reaching out?" />
          {!cooldown && (
            <View style={styles.starters} accessibilityLabel="Quick starts">
              {REQUEST_STARTERS.map((s) => (
                <Chip key={s} label={s} onPress={() => setNote((n) => applyStarter(n, s, NOTE_MAX))} />
              ))}
            </View>
          )}
          {error && <Text style={styles.strong} accessibilityRole="alert">{error}</Text>}
          <Button label={busy ? "Sending" : "Send request"} disabled={busy || cooldown !== null} onPress={send} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40, gap: 20 },
  form: { gap: 16 },
  seller: { flexDirection: "row", alignItems: "center", gap: 12 },
  name: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
  post: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, padding: 12 },
  thumb: { width: 64, height: 64, borderRadius: radius.sm },
  blank: { backgroundColor: colors.wash },
  postText: { flex: 1, gap: 6 },
  title: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
  starters: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  label: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
  count: { fontFamily: fonts.mono, fontSize: 12, color: colors.inkSoft },
  input: {
    minHeight: 90, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, padding: 12,
    fontFamily: fonts.sans, fontSize: 16, color: colors.ink, textAlignVertical: "top",
  },
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
  strong: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
});
