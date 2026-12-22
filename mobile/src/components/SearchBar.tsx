import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { router } from "expo-router";
import { ScanLine, Search } from "lucide-react-native";
import { colors, fonts, radius } from "~/theme";

type Props = Omit<TextInputProps, "style"> & { onSubmit: (text: string) => void; /** The Scan button (sellers at a handover). */ scan?: boolean };

/** §8 SearchBar: input with the dark Scan pill inside, right-aligned. */
export function SearchBar({ onSubmit, scan = true, ...rest }: Props) {
  return (
    <View style={styles.wrap}>
      <Search size={18} color={colors.inkSoft} strokeWidth={1.8} />
      <TextInput
        placeholder="Search pieces, services, sellers" placeholderTextColor={colors.inkSoft}
        returnKeyType="search" autoCapitalize="none" autoCorrect={false} maxLength={60}
        onSubmitEditing={(e) => onSubmit(e.nativeEvent.text.trim())}
        style={styles.input} accessibilityLabel="Search" {...rest}
      />
      {scan && (
        <Pressable onPress={() => router.push("/handover/scan")} style={styles.scan} accessibilityRole="button" accessibilityLabel="Scan a handover code">
          <ScanLine size={16} color={colors.paper} strokeWidth={2.4} />
          <Text style={styles.scanText}>Scan</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: colors.line,
    borderRadius: radius.sm, paddingLeft: 12, paddingRight: 5, minHeight: 44,
  },
  scan: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: colors.ink, borderRadius: radius.pill, paddingHorizontal: 12, height: 34 },
  scanText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.paper },
  input: { flex: 1, fontFamily: fonts.sans, fontSize: 16, color: colors.ink, paddingVertical: 10 },
});
