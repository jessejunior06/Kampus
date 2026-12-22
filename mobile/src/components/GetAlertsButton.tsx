import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Bell } from "lucide-react-native";
import type { AlertInput } from "@/lib/alerts/input";
import { saveAlert } from "~/lib/alerts";
import { colors, fonts, radius } from "~/theme";
import { ErrorText } from "./TextField";

/** On Explore: save this search, and hear when someone posts something matching (migration 30). */
export function GetAlertsButton({ alert }: { alert: AlertInput }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setState("busy"); setError(null);
    const res = await saveAlert(alert);
    if (res.ok) return setState("done");
    setState("idle"); setError(res.error);
  }

  if (state === "done") {
    return (
      <Pressable onPress={() => router.push("/profile/alerts")} accessibilityRole="link">
        <Text style={styles.note}>Alert on. We&apos;ll tell you when someone posts this. <Text style={styles.link}>Manage alerts</Text></Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.wrap}>
      <Pressable onPress={save} disabled={state === "busy"} style={styles.button} accessibilityRole="button">
        <Bell size={16} color={colors.ink} strokeWidth={1.8} />
        <Text style={styles.label}>{state === "busy" ? "Saving" : "Get alerts for this search"}</Text>
      </Pressable>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  button: {
    alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, height: 36,
    borderWidth: 1, borderColor: "rgba(28, 25, 23, 0.2)", borderRadius: radius.pill, paddingHorizontal: 14,
  },
  label: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  note: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
  link: { color: colors.indigo, textDecorationLine: "underline" },
});
