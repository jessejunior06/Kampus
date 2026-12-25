import { useState } from "react";
import { ActionSheetIOS, Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { ImagePlus, SendHorizontal, X } from "lucide-react-native";
import { MESSAGE_MAX } from "@/lib/messages/input";
import { sendMessage, sendPhoto, type Message } from "~/lib/chats";
import { tap } from "~/lib/haptics";
import { pickPhoto } from "~/lib/photo";
import { colors, fonts, radius } from "~/theme";
import { quoteAuthor } from "./MessageBubble";

type Props = {
  chatId: string;
  otherName: string;
  cooldown: string | null;
  replyTo: Message | null;
  onCancelReply: () => void;
  onSent: (message: Message) => void;
  onTyping: () => void;
};

/** Text, or a photo with an optional caption; either can be a reply. Locked during the 24h cooldown. */
export function ChatComposer({ chatId, otherName, cooldown, replyTo, onCancelReply, onSent, onTyping }: Props) {
  const [body, setBody] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locked = cooldown !== null;
  const canSend = !locked && !busy && (photo !== null || body.trim().length > 0);

  async function choose(source: "library" | "camera") {
    const picked = await pickPhoto(source);
    if (!picked) return;
    if ("error" in picked) return setError(picked.error);
    setPhoto(picked.uri); setError(null);
  }

  function attach() {
    const options = ["Choose from library", "Take a photo", "Cancel"];
    const pick = (i: number) => (i === 0 ? choose("library") : i === 1 ? choose("camera") : undefined);
    if (Platform.OS === "ios") ActionSheetIOS.showActionSheetWithOptions({ options, cancelButtonIndex: 2 }, (i) => void pick(i));
    else Alert.alert("Send a photo", undefined, options.map((text, i) => ({ text, style: i === 2 ? "cancel" : "default", onPress: () => void pick(i) })));
  }

  async function send() {
    if (!canSend) return;
    setBusy(true);
    const text = body.trim();
    const res = photo ? await sendPhoto(chatId, photo, text, replyTo?.id ?? null) : await sendMessage(chatId, text, replyTo?.id ?? null);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    tap();
    setBody(""); setPhoto(null); setError(null);
    onCancelReply();
    onSent(res.data.message);
  }

  return (
    <View style={styles.wrap}>
      {locked && <Text style={styles.note}>{cooldown}</Text>}
      {replyTo && (
        <View style={styles.reply}>
          <View style={styles.replyText}>
            <Text style={styles.replyWho}>Replying to {quoteAuthor(replyTo.mine, otherName)}</Text>
            <Text style={styles.note} numberOfLines={1}>{replyTo.body || "Photo"}</Text>
          </View>
          <Pressable onPress={onCancelReply} hitSlop={8} accessibilityRole="button" accessibilityLabel="Cancel reply">
            <X size={18} color={colors.inkSoft} strokeWidth={1.8} />
          </Pressable>
        </View>
      )}
      {photo && (
        <View style={styles.preview}>
          <Image source={photo} style={styles.thumb} contentFit="cover" />
          <Pressable onPress={() => setPhoto(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Remove photo">
            <X size={18} color={colors.inkSoft} strokeWidth={1.8} />
          </Pressable>
        </View>
      )}
      {error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
      <View style={styles.row}>
        <Pressable onPress={attach} disabled={locked || busy} hitSlop={6} style={styles.icon} accessibilityRole="button" accessibilityLabel="Attach a photo">
          <ImagePlus size={22} color={locked ? "rgba(28, 25, 23, 0.3)" : colors.ink} strokeWidth={1.8} />
        </Pressable>
        <TextInput
          value={body} editable={!locked} maxLength={MESSAGE_MAX} multiline
          onChangeText={(t) => { setBody(t); if (t) onTyping(); }}
          placeholder={locked ? "" : photo ? "Add a caption" : "Write a message"} placeholderTextColor={colors.inkSoft}
          style={styles.input} accessibilityLabel="Message"
        />
        <Pressable onPress={send} disabled={!canSend} style={[styles.send, !canSend && styles.sendOff]} accessibilityRole="button" accessibilityLabel="Send">
          <SendHorizontal size={20} color={colors.paper} strokeWidth={2.4} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8, paddingTop: 8, borderTopWidth: 1, borderColor: colors.line },
  row: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  icon: { height: 44, justifyContent: "center" },
  input: {
    flex: 1, minHeight: 44, maxHeight: 120, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm,
    paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.sans, fontSize: 16, color: colors.ink,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.ink, alignItems: "center", justifyContent: "center" },
  sendOff: { backgroundColor: "rgba(28, 25, 23, 0.2)" },
  reply: { flexDirection: "row", alignItems: "center", gap: 8, borderLeftWidth: 2, borderColor: colors.accent, paddingLeft: 8 },
  replyText: { flex: 1, minWidth: 0 },
  replyWho: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink },
  preview: { flexDirection: "row", alignItems: "center", gap: 8 },
  thumb: { width: 64, height: 64, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line },
  note: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
  error: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
});
