import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { Search } from "lucide-react-native";
import { colors, fonts, radius } from "~/theme";

type Props = Omit<TextInputProps, "style"> & { onSubmit: (text: string) => void };

/** §8 SearchBar. The Scan button joins it with handovers (phase 5). */
export function SearchBar({ onSubmit, ...rest }: Props) {
  return (
    <View style={styles.wrap}>
      <Search size={18} color={colors.inkSoft} strokeWidth={1.8} />
      <TextInput
        placeholder="Search pieces, services, sellers" placeholderTextColor={colors.inkSoft}
        returnKeyType="search" autoCapitalize="none" autoCorrect={false} maxLength={60}
        onSubmitEditing={(e) => onSubmit(e.nativeEvent.text.trim())}
        style={styles.input} accessibilityLabel="Search" {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: colors.line,
    borderRadius: radius.sm, paddingHorizontal: 12, minHeight: 44,
  },
  input: { flex: 1, fontFamily: fonts.sans, fontSize: 16, color: colors.ink, paddingVertical: 10 },
});
