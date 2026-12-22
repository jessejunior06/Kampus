import { ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, fonts } from "~/theme";
import { BackButton } from "./BackButton";
import { Placeholder } from "./Placeholder";

type Props = { title: string; back: string; loading?: boolean; error?: string | null; children?: React.ReactNode };

/** The shell every settings page shares: back, title, then a loading or error state or the content. */
export function SettingsPage({ title, back, loading, error, children }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <BackButton label={back} />
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {error ? <Text style={styles.note}>{error}</Text> : loading ? <Placeholder label={`Loading ${title.toLowerCase()}`} /> : children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 48, gap: 16 },
  title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.5, color: colors.ink },
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
});
