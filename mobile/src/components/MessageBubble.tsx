import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { REACTIONS, type Reaction, type ReactionView } from "@/lib/messages/reactions";
import { API_BASE } from "~/lib/api";
import { photoUrl, type Message } from "~/lib/chats";
import { colors, fonts, radius } from "~/theme";

type Props = {
  message: Message;
  otherName: string;
  reactions: ReactionView[];
  seen: string | null;
  picking: boolean;
  authHeader: Record<string, string> | null;
  onLongPress: () => void;
  onReact: (emoji: Reaction | null) => void;
  onReply: () => void;
};

/** "You" or the other person, for reply quotes. */
export const quoteAuthor = (mine: boolean, otherName: string) => (mine ? "You" : otherName);

/** One message. Hold it to react or reply (migrations 19 and 29). */
export function MessageBubble({ message, otherName, reactions, seen, picking, authHeader, onLongPress, onReact, onReply }: Props) {
  const { mine, replyTo } = message;
  const current = reactions.find((r) => r.mine)?.emoji ?? null;
  const counts = reactions.reduce<Record<string, { n: number; yours: boolean }>>((acc, r) => {
    const prev = acc[r.emoji] ?? { n: 0, yours: false };
    return { ...acc, [r.emoji]: { n: prev.n + 1, yours: prev.yours || r.mine } };
  }, {});
  const align = mine ? styles.end : styles.start;

  return (
    <View style={[styles.wrap, align]}>
      {picking && (
        <View style={[styles.picker, align]} accessibilityLabel="React">
          {REACTIONS.map((emoji) => (
            <Pressable key={emoji} onPress={() => onReact(current === emoji ? null : emoji)} style={[styles.pick, current === emoji && styles.pickOn]}
              accessibilityRole="button" accessibilityState={{ selected: current === emoji }}>
              <Text style={styles.emoji}>{emoji}</Text>
            </Pressable>
          ))}
          <Pressable onPress={onReply} style={styles.replyButton} accessibilityRole="button">
            <Text style={styles.replyText}>Reply</Text>
          </Pressable>
        </View>
      )}
      <Pressable onLongPress={onLongPress} delayLongPress={300} accessibilityHint="Hold to react or reply"
        style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
        {replyTo && (
          <View style={[styles.quote, mine && styles.quoteMine]}>
            <Text style={[styles.quoteWho, mine && styles.onInk]}>{quoteAuthor(replyTo.mine, otherName)}</Text>
            <Text style={[styles.quoteText, mine && styles.onInkSoft]} numberOfLines={2}>{replyTo.text}</Text>
          </View>
        )}
        {message.photo === "live" && authHeader && (
          <Image source={{ uri: photoUrl(API_BASE, message.id), headers: authHeader }} style={styles.photo}
            contentFit="cover" accessibilityLabel="Photo" />
        )}
        {message.photo === "expired" && <Text style={[styles.expired, mine && styles.onInkSoft]}>Photo expired</Text>}
        {message.body !== "" && <Text style={[styles.body, mine && styles.onInk]}>{message.body}</Text>}
        <Text style={[styles.time, mine && styles.onInkSoft]}>{message.time}</Text>
      </Pressable>
      {Object.keys(counts).length > 0 && (
        <View style={[styles.chips, align]}>
          {Object.entries(counts).map(([emoji, { n, yours }]) => (
            <Text key={emoji} style={[styles.chip, yours && styles.chipYours]}>{emoji}{n > 1 ? ` ${n}` : ""}</Text>
          ))}
        </View>
      )}
      {seen && <Text style={styles.seen}>{seen}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4, maxWidth: "100%" },
  start: { alignSelf: "flex-start", alignItems: "flex-start" },
  end: { alignSelf: "flex-end", alignItems: "flex-end" },
  bubble: { maxWidth: "80%", borderRadius: radius.card, paddingHorizontal: 12, paddingVertical: 8, gap: 4 },
  mine: { backgroundColor: colors.ink },
  theirs: { borderWidth: 1, borderColor: colors.line },
  quote: { borderLeftWidth: 2, borderColor: colors.accent, paddingLeft: 8 },
  quoteMine: { borderColor: colors.accentSoft },
  quoteWho: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.ink },
  quoteText: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
  photo: { width: 220, height: 220, borderRadius: radius.sm },
  expired: { fontFamily: fonts.sans, fontSize: 13, fontStyle: "italic", color: colors.inkSoft },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 22, color: colors.ink },
  time: { fontFamily: fonts.mono, fontSize: 11, color: colors.inkSoft, alignSelf: "flex-end" },
  onInk: { color: colors.paper },
  onInkSoft: { color: "rgba(246, 241, 231, 0.7)" },
  picker: { flexDirection: "row", alignItems: "center", gap: 2, borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, padding: 4, backgroundColor: colors.paper },
  pick: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  pickOn: { backgroundColor: "rgba(28, 25, 23, 0.1)" },
  emoji: { fontSize: 20 },
  replyButton: { paddingHorizontal: 10, height: 36, justifyContent: "center" },
  replyText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  chips: { flexDirection: "row", gap: 4 },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 6, fontSize: 13, overflow: "hidden" },
  chipYours: { borderColor: "rgba(28, 25, 23, 0.3)", backgroundColor: "rgba(28, 25, 23, 0.06)" },
  seen: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft },
});
