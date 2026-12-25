import { StyleSheet, Text, View } from "react-native";
import { useNetworkState } from "expo-network";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts } from "~/theme";

/** A thin bar at the top while the phone has no connection, instead of every screen failing on its own. */
export function OfflineBar() {
  const { isConnected, isInternetReachable } = useNetworkState();
  const insets = useSafeAreaInsets();
  // Unknown (undefined) counts as online, so the bar never flashes while the phone checks.
  const offline = isConnected === false || isInternetReachable === false;
  if (!offline) return null;
  return (
    <View style={[styles.bar, { paddingTop: insets.top + 6 }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Text style={styles.text}>You&apos;re offline. SlydThru will catch up when you reconnect.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 10, backgroundColor: colors.ink, paddingBottom: 8, paddingHorizontal: 16 },
  text: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.paper, textAlign: "center" },
});
