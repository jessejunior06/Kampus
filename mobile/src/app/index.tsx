import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Button } from "~/components/Button";
import { Screen } from "~/components/Screen";
import { loadAccount, screenFor, type AccountState } from "~/lib/account";
import { isConfigured } from "~/lib/supabase";
import { colors } from "~/theme";

/** The front door: sends everyone to the screen their account belongs on. */
export default function Gate() {
  const [error, setError] = useState<string | null>(null);

  const go = useCallback((state: AccountState) => {
    if (state.kind === "signed-out") router.replace("/sign-in");
    else if (state.kind === "second-factor") router.replace("/two-factor");
    else if (state.kind === "ready") router.replace(screenFor(state.account.next));
    else setError(state.error);
  }, []);

  useEffect(() => {
    if (isConfigured) void loadAccount().then(go);
  }, [go]);

  function retry() {
    setError(null);
    void loadAccount().then(go);
  }

  if (!isConfigured) {
    return (
      <Screen title="Not connected" sub="Add the Supabase settings and the API address in mobile/.env.local." />
    );
  }
  if (error) {
    return (
      <Screen title="Couldn't load Kampus" sub={error}>
        <Button label="Try again" onPress={retry} />
      </Screen>
    );
  }
  return (
    <View style={styles.wait} accessibilityLabel="Loading Kampus">
      <ActivityIndicator color={colors.ink} />
    </View>
  );
}

const styles = StyleSheet.create({
  wait: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper },
});
