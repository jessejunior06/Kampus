import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { alertHref, isPaused, MAX_ALERTS } from "@/lib/alerts/input";
import { BackButton } from "~/components/BackButton";
import { Button } from "~/components/Button";
import { Placeholder } from "~/components/Placeholder";
import { ErrorText } from "~/components/TextField";
import { deleteAlert, loadAlerts, resumeAlerts, type Alert } from "~/lib/alerts";
import { NETWORK_ERROR } from "~/lib/api";
import { openHref } from "~/lib/links";
import { colors, fonts, radius } from "~/theme";

/** Profile → Alerts (migration 30): saved searches, with Delete; paused ones can be turned back on. */
export default function Alerts() {
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    const list = await loadAlerts();
    if (list) setAlerts(list); else setError(NETWORK_ERROR);
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function run(key: string, action: () => Promise<{ ok: boolean; error?: string }>) {
    setBusy(key); setError(null);
    const res = await action();
    setBusy(null);
    if (!res.ok) return setError(res.error ?? NETWORK_ERROR);
    await load();
  }

  const now = new Date();
  const paused = (alerts ?? []).some((a) => isPaused(a.lastUsedAt, now));
  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <BackButton label="Back to your profile" />
        <Text style={styles.title} accessibilityRole="header">Alerts</Text>
        <Text style={styles.note}>
          We tell you when someone posts something matching a saved search. Posts you&apos;ve saved tell you when their price drops.
        </Text>
        {!alerts ? (error ? <ErrorText>{error}</ErrorText> : <Placeholder label="Loading alerts" />)
          : alerts.length === 0 ? (
            <Pressable onPress={() => openHref("/explore")} accessibilityRole="link">
              <Text style={styles.note}>
                No alerts yet. Search or pick a category on <Text style={styles.link}>Explore</Text>, then tap &ldquo;Get alerts for this search&rdquo;.
              </Text>
            </Pressable>
          ) : (
            <View style={styles.list}>
              {paused && (
                <View style={styles.paused}>
                  <Text style={[styles.note, styles.grow]}>Some alerts paused after 60 days without a visit.</Text>
                  <Button label="Turn back on" disabled={busy !== null} onPress={() => run("resume", resumeAlerts)} />
                </View>
              )}
              {alerts.map((a) => (
                <View key={a.id} style={styles.row}>
                  <Pressable onPress={() => openHref(alertHref(a))} style={styles.grow} accessibilityRole="link">
                    <Text style={styles.label} numberOfLines={1}>{a.label}</Text>
                    <Text style={styles.small}>{isPaused(a.lastUsedAt, now) ? "Paused" : "On"}</Text>
                  </Pressable>
                  <Button label={busy === a.id ? "Deleting" : "Delete"} variant="outline" disabled={busy !== null}
                    onPress={() => run(a.id, () => deleteAlert(a.id))} />
                </View>
              ))}
              <ErrorText>{error}</ErrorText>
              <Text style={styles.small}>{alerts.length} of {MAX_ALERTS}. At most one notification per alert every 6 hours.</Text>
            </View>
          )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.5, color: colors.ink },
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
  link: { color: colors.indigo, textDecorationLine: "underline" },
  list: { gap: 10 },
  paused: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, padding: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, padding: 12 },
  grow: { flex: 1, minWidth: 0 },
  label: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
  small: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
});
