import { useState } from "react";
import { Alert, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { REPORT_REASONS, REPORT_SENT, type ReportReason, type ReportTarget } from "@/lib/safety/input";
import { sendReport } from "~/lib/browse";
import { colors, fonts, radius } from "~/theme";
import { Button } from "./Button";

type Props = { visible: boolean; onClose: () => void; targetType: ReportTarget; targetId: string };

/** §8 ReportSheet: a bottom sheet with the eight reasons, in the website's order. */
export function ReportSheet({ visible, onClose, targetType, targetId }: Props) {
  const [sending, setSending] = useState<ReportReason | null>(null);

  async function report(reason: ReportReason) {
    setSending(reason);
    const res = await sendReport(targetType, targetId, reason);
    setSending(null);
    onClose();
    Alert.alert(res.ok ? REPORT_SENT : res.error);
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close" />
      <SafeAreaView edges={["bottom"]} style={styles.sheet}>
        <Text style={styles.title}>Report</Text>
        <Text style={styles.sub}>Pick the closest reason. An admin reviews every report.</Text>
        <View style={styles.list}>
          {REPORT_REASONS.map((r) => (
            <Pressable key={r.value} disabled={sending !== null} onPress={() => report(r.value)}
              style={({ pressed }) => [styles.reason, pressed && styles.pressed]} accessibilityRole="button">
              <Text style={styles.reasonText}>{sending === r.value ? "Sending…" : r.label}</Text>
            </Pressable>
          ))}
        </View>
        <Button label="Cancel" variant="outline" onPress={onClose} />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: "rgba(28, 25, 23, 0.4)" },
  sheet: { backgroundColor: colors.paper, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, padding: 20, gap: 12 },
  title: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
  sub: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft },
  list: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, overflow: "hidden" },
  reason: { paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderColor: colors.line },
  pressed: { backgroundColor: colors.wash },
  reasonText: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink },
});
