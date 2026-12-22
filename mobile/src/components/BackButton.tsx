import { Pressable } from "react-native";
import { router } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { colors } from "~/theme";

/** Back one screen, or Home when there's nothing behind (opened from a link). */
export function BackButton({ label = "Back" }: { label?: string }) {
  const back = () => (router.canGoBack() ? router.back() : router.replace("/home"));
  return (
    <Pressable onPress={back} hitSlop={10} accessibilityRole="button" accessibilityLabel={label}>
      <ArrowLeft size={24} color={colors.ink} strokeWidth={1.8} />
    </Pressable>
  );
}
