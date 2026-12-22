import { useEffect, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { Home, MessageCircle, Plus, Search, User, type LucideIcon } from "lucide-react-native";
import { loadInbox } from "~/lib/chats";
import { colors, fonts, radius } from "~/theme";

/** How often the Chats badge refreshes while the app is open. Opening a tab refreshes it too. */
const BADGE_MS = 60_000;

/** §9: unread chats + pending requests + people who added you, max "9+". */
function useChatsBadge(tabIndex: number): string | null {
  const [badge, setBadge] = useState<string | null>(null);
  useEffect(() => {
    const refresh = () => { if (AppState.currentState === "active") void loadInbox().then((r) => r.ok && setBadge(r.data.badge)); };
    refresh();
    const timer = setInterval(refresh, BADGE_MS);
    return () => clearInterval(timer);
  }, [tabIndex]);
  return badge;
}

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
  const chatsBadge = useChatsBadge(state.index);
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
            <View>
              <tab.Icon size={24} color={active ? colors.ink : colors.inkSoft} strokeWidth={active ? 2.4 : 1.8} />
              {route.name === "chats" && chatsBadge && (
                <View style={styles.badge} accessibilityLabel={`${chatsBadge} new`}><Text style={styles.badgeText}>{chatsBadge}</Text></View>
              )}
            </View>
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
  badge: {
    position: "absolute", top: -6, right: -12, minWidth: 18, height: 18, borderRadius: radius.pill,
    backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", paddingHorizontal: 5,
  },
  badgeText: { fontFamily: fonts.sansBold, fontSize: 10, color: colors.paper },
  // The one shadow §8 allows.
  fab: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center",
    marginTop: -20, shadowColor: colors.accent, shadowOpacity: 0.5, shadowRadius: 10, shadowOffset: { width: 0, height: 8 }, elevation: 6,
  },
});
