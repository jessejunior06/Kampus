import { Tabs } from "expo-router/js-tabs";
import { TabBar } from "~/components/TabBar";
import { colors } from "~/theme";

/** The five §8 tabs. Sell and Chats fill in with phases 3 and 4 (docs/mobile-plan.md). */
export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.paper } }}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="explore" />
      <Tabs.Screen name="sell" />
      <Tabs.Screen name="chats" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
