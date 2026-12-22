import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { Home, MessageCircle, Plus, Search, User, type LucideIcon } from "lucide-react-native";
import { colors, fonts } from "~/theme";

const TABS: Record<string, { label: string; Icon: LucideIcon }> = {
  home: { label: "Home", Icon: Home },
  explore: { label: "Explore", Icon: Search },
  sell: { label: "Sell", Icon: Plus },
  chats: { label: "Chats", Icon: MessageCircle },
  profile: { label: "Profile", Icon: User },
};

/** §8 TabBar: five tabs, Sell as the raised orange button. Active icons are heavier. */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {state.routes.map((route, i) => {
        const tab = TABS[route.name];
        if (!tab) return null;
        const active = state.index === i;
        const go = () => { if (!active) navigateToTab(route.key); };
        if (route.name === "sell") {
          return (
            <View key={route.key} style={styles.slot}>
              <Pressable onPress={go} style={styles.fab} accessibilityRole="button" accessibilityLabel="Sell">
                <tab.Icon size={26} color={colors.paper} strokeWidth={2.4} />
              </Pressable>
            </View>
          );
        }
        return (
          <Pressable key={route.key} onPress={go} style={styles.slot} accessibilityRole="tab"
            accessibilityState={{ selected: active }} accessibilityLabel={tab.label}>
            <tab.Icon size={24} color={active ? colors.ink : colors.inkSoft} strokeWidth={active ? 2.4 : 1.8} />
            <Text style={[styles.label, active && styles.labelOn]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", backgroundColor: colors.paper, borderTopWidth: 1, borderColor: colors.line, paddingTop: 8 },
  slot: { flex: 1, alignItems: "center", gap: 2, minHeight: 44 },
  label: { fontFamily: fonts.sans, fontSize: 11, color: colors.inkSoft },
  labelOn: { fontFamily: fonts.sansMedium, color: colors.ink },
  // The one shadow §8 allows.
  fab: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center",
    marginTop: -20, shadowColor: colors.accent, shadowOpacity: 0.5, shadowRadius: 10, shadowOffset: { width: 0, height: 8 }, elevation: 6,
  },
});
