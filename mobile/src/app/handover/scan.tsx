import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useIsFocused } from "expo-router";
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { SafeAreaView } from "react-native-safe-area-context";
import { TOKEN_PATTERN } from "@/lib/handover/input";
import { BackButton } from "~/components/BackButton";
import { Button } from "~/components/Button";
import { ErrorText, TextField } from "~/components/TextField";
import { confirmHandover } from "~/lib/handover";
import { success } from "~/lib/haptics";
import { colors, fonts, radius } from "~/theme";

/** §9 /handover/scan: the seller scans the buyer's QR, or types the 6-digit code. */
export default function ScanHandover() {
  const [permission, requestPermission] = useCameraPermissions();
  const focused = useIsFocused();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const lastSeen = useRef<string | null>(null);
  const digits = code.replace(/\D/g, "");

  async function confirm(body: { token: string } | { code: string }) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true); setError(null);
    const res = await confirmHandover(body);
    inFlight.current = false;
    setBusy(false);
    if (!res.ok) return setError(res.error);
    success();
    router.replace({ pathname: "/handover/[id]", params: { id: res.data.id } });
  }

  function onScan({ data }: BarcodeScanningResult) {
    // The camera reports the same code many times a second: act once per code.
    if (data === lastSeen.current || inFlight.current) return;
    lastSeen.current = data;
    if (!TOKEN_PATTERN.test(data)) return setError("That isn't a SlydThru handover code.");
    void confirm({ token: data });
  }

  const granted = permission?.granted ?? false;
  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <BackButton label="Back" />
          <Text style={styles.title} accessibilityRole="header">Confirm a handover</Text>
          <Text style={styles.note}>Once the buyer has the item, scan the code on their phone. You both get a receipt.</Text>
          <View style={styles.camera}>
            {granted && focused ? (
              <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                onBarcodeScanned={busy ? undefined : onScan} accessibilityLabel="Camera view" />
            ) : (
              <View style={styles.cameraOff}>
                <Text style={styles.note}>
                  {permission && !permission.canAskAgain && !granted
                    ? "Camera is blocked. Allow it for SlydThru in Settings, or type the code below."
                    : "Point your camera at the buyer's QR."}
                </Text>
                {!granted && permission?.canAskAgain !== false && <Button label="Start camera" onPress={() => void requestPermission()} />}
              </View>
            )}
          </View>
          {busy && <Text style={styles.note}>Checking the code</Text>}
          <TextField label="Enter code manually" value={code} onChangeText={setCode} keyboardType="number-pad"
            maxLength={7} placeholder="000 000" mono autoComplete="off" />
          <Button label="Confirm handover" variant="outline" disabled={busy || !/^\d{6}$/.test(digits)}
            onPress={() => void confirm({ code: digits })} />
          <ErrorText>{error}</ErrorText>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, paddingBottom: 40, gap: 16 },
  title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.5, color: colors.ink },
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft, textAlign: "center" },
  camera: { aspectRatio: 1, borderRadius: radius.card, overflow: "hidden", borderWidth: 1, borderColor: colors.line, backgroundColor: "rgba(28, 25, 23, 0.05)" },
  cameraOff: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 20 },
});
