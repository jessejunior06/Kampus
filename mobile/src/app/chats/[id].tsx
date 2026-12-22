import { useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { seenLabel, typingLabel } from "@/lib/messages/reactions";
import { Avatar } from "~/components/Avatar";
import { BackButton } from "~/components/BackButton";
import { ChatComposer } from "~/components/ChatComposer";
import { MessageBubble } from "~/components/MessageBubble";
import { Placeholder } from "~/components/Placeholder";
import { SafetyMenu } from "~/components/SafetyMenu";
import type { Chat, Message } from "~/lib/chats";
import { useAuthHeader } from "~/lib/use-auth-header";
import { useChat } from "~/lib/use-chat";
import { colors, fonts, radius } from "~/theme";

/** §9 /chats/[id]: one conversation. */
export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { chat, error, typing, onSent, onTyping, onReact } = useChat(id);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {error ? (
          <View style={styles.pad}><BackButton label="Back to chats" /><Text style={styles.note}>{error}</Text></View>
        ) : !chat ? (
          <View style={styles.pad}><BackButton label="Back to chats" /><Placeholder label="Loading chat" /></View>
        ) : (
          <Thread chat={chat} typing={typing} onSent={onSent} onTyping={onTyping} onReact={onReact} />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

type ThreadProps = Pick<ReturnType<typeof useChat>, "typing" | "onSent" | "onTyping" | "onReact"> & { chat: Chat };

function Thread({ chat, typing, onSent, onTyping, onReact }: ThreadProps) {
  const { header, messages, reactions, seenAt, cooldown, banner } = chat;
  const [picking, setPicking] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const list = useRef<FlatList<Message>>(null);
  const authHeader = useAuthHeader();
  const lastMine = [...messages].reverse().find((m) => m.mine);
  const seen = seenLabel(seenAt, lastMine?.createdAt ?? null, new Date());

  useEffect(() => { list.current?.scrollToEnd({ animated: false }); }, [messages.length]);

  const openProfile = () => header.otherId && router.push({ pathname: "/profile/[id]", params: { id: header.otherId } });
  const price = header.post?.priceGhs;

  return (
    <View style={styles.flex}>
      <View style={styles.header}>
        <View style={styles.headRow}>
          <BackButton label="Back to chats" />
          <Pressable onPress={openProfile} disabled={!header.otherId} style={styles.who} accessibilityRole="link"
            accessibilityLabel={`View ${header.otherName}'s profile`}>
            <Avatar name={header.otherName} src={header.otherAvatarUrl} />
            <View style={styles.whoText}>
              <Text style={styles.name} numberOfLines={1}>{header.otherName}</Text>
              {header.otherUsername && <Text style={styles.small} numberOfLines={1}>@{header.otherUsername}</Text>}
            </View>
          </Pressable>
          {header.otherId && (
            <SafetyMenu report={{ targetType: "user", targetId: header.otherId }}
              block={{ userId: header.otherId, name: header.otherName }} onBlocked={() => router.replace("/chats")} />
          )}
        </View>
        {header.post && (
          <Pressable onPress={() => router.push({ pathname: "/posts/[id]", params: { id: header.post!.id } })}
            style={styles.about} accessibilityRole="link">
            <Text style={styles.aboutText} numberOfLines={1}>
              About: {header.post.title}{price != null ? <Text style={styles.mono}> · GH₵ {price.toLocaleString()}</Text> : null}
            </Text>
          </Pressable>
        )}
        {header.post && header.otherId && !header.post.board && (
          // §9: the buyer shows a QR at the handover; the seller scans it.
          <Pressable style={styles.handover} accessibilityRole="link"
            onPress={() => header.post!.mine ? router.push("/handover/scan")
              : router.push({ pathname: "/handover/new", params: { post: header.post!.id } })}>
            <Text style={styles.aboutText}>{header.post.mine ? "Scan code" : "Handover code"}</Text>
          </Pressable>
        )}
        <Text style={styles.small}>{banner}</Text>
      </View>
      <FlatList
        ref={list} data={messages} keyExtractor={(m) => m.id} style={styles.flex}
        contentContainerStyle={styles.messages}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={<Text style={[styles.note, styles.center]}>No messages yet. Say hello.</Text>}
        renderItem={({ item }) => (
          <MessageBubble message={item} otherName={header.otherName} reactions={reactions[item.id] ?? []}
            seen={item.id === lastMine?.id ? seen : null} picking={picking === item.id} authHeader={authHeader}
            onLongPress={() => setPicking(picking === item.id ? null : item.id)}
            onReact={(emoji) => { setPicking(null); void onReact(item.id, emoji); }}
            onReply={() => { setPicking(null); setReplyTo(item); }} />
        )}
        keyboardShouldPersistTaps="handled"
      />
      <View style={styles.pad}>
        <Text style={styles.small} accessibilityLiveRegion="polite">{typing ? typingLabel(header.otherName) : " "}</Text>
        <ChatComposer chatId={header.id} otherName={header.otherName} cooldown={cooldown} replyTo={replyTo}
          onCancelReply={() => setReplyTo(null)} onSent={onSent} onTyping={onTyping} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  flex: { flex: 1 },
  pad: { paddingHorizontal: 16, paddingBottom: 8, gap: 4 },
  header: { paddingHorizontal: 16, paddingBottom: 10, gap: 8, borderBottomWidth: 1, borderColor: colors.line },
  headRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  who: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minWidth: 0 },
  whoText: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
  small: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 17, color: colors.inkSoft },
  about: { alignSelf: "flex-start", maxWidth: "100%", borderWidth: 1, borderColor: "rgba(232, 93, 63, 0.5)", borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 2 },
  aboutText: { fontFamily: fonts.sans, fontSize: 12, color: colors.ink },
  mono: { fontFamily: fonts.mono },
  handover: { alignSelf: "flex-start", borderWidth: 1, borderColor: "rgba(28, 25, 23, 0.2)", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 2 },
  messages: { padding: 16, gap: 10, flexGrow: 1 },
  note: { fontFamily: fonts.sans, fontSize: 15, color: colors.inkSoft },
  center: { textAlign: "center" },
});
