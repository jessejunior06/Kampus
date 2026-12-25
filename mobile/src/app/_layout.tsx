import { View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from "@expo-google-fonts/bricolage-grotesque";
import { Gabarito_400Regular, Gabarito_500Medium, Gabarito_700Bold } from "@expo-google-fonts/gabarito";
import { SpaceMono_400Regular, SpaceMono_700Bold } from "@expo-google-fonts/space-mono";
import { OfflineBar } from "~/components/OfflineBar";
import { usePushTaps } from "~/lib/use-push-taps";
import { colors } from "~/theme";

/** Root: the three §8 fonts load before anything shows; paper background everywhere. */
export default function RootLayout() {
  const [loaded, error] = useFonts({
    BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold,
    Gabarito_400Regular, Gabarito_500Medium, Gabarito_700Bold,
    SpaceMono_400Regular, SpaceMono_700Bold,
  });
  usePushTaps(loaded || Boolean(error));
  // Paper-coloured for the moment the fonts take to load (a failed font load still shows the app).
  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: colors.paper }} />;
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }} />
      <OfflineBar />
    </>
  );
}
