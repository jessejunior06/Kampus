import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, fonts } from "~/theme";

/** The wordmark: "SlydThru" in display type with the orange dot (§9). */
export function Wordmark() {
  return (
    <Text style={styles.wordmark} accessibilityRole="header">
      SlydThru<Text style={styles.dot}> .</Text>
    </Text>
  );
}

type Props = { title?: string; sub?: string; children?: ReactNode };

/** A full-screen form page: wordmark, optional title and sub, then the content. */
export function Screen({ title, sub, children }: Props) {
  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Wordmark />
          {(title || sub) && (
            <View style={styles.heading}>
              {title && <Text style={styles.title}>{title}</Text>}
              {sub && <Text style={styles.sub}>{sub}</Text>}
            </View>
          )}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 40, gap: 20 },
  wordmark: { fontFamily: fonts.display, fontSize: 32, color: colors.ink, letterSpacing: -0.5 },
  dot: { color: colors.accent },
  heading: { gap: 6, marginTop: 12 },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, letterSpacing: -0.5 },
  sub: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 22, color: colors.inkSoft },
});
