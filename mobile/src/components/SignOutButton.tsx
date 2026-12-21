import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { signOut } from "~/lib/account";
import { Button } from "./Button";

/** Log out of this phone only, under a dashed rule (as on the website's hold screens). */
export function SignOutButton() {
  return (
    <View style={styles.rule}>
      <Button label="Log out" variant="outline" onPress={async () => { await signOut(); router.replace("/sign-in"); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  rule: { borderTopWidth: 1, borderStyle: "dashed", borderColor: "rgba(28, 25, 23, 0.15)", paddingTop: 20 },
});
