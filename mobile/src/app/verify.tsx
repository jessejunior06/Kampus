import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { BackButton } from "~/components/BackButton";
import { Button } from "~/components/Button";
import { PhotoPicker } from "~/components/PhotoPicker";
import { Placeholder } from "~/components/Placeholder";
import { ErrorText } from "~/components/TextField";
import { NETWORK_ERROR } from "~/lib/api";
import { loadVerifyState, submitDocument, type VerifyState } from "~/lib/verify";
import { colors, fonts, radius } from "~/theme";

/** §9 /verify: Tier 0 → Tier 1. Upload, then pending / approved / rejected with the reason. */
export default function Verify() {
  const [state, setState] = useState<VerifyState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    void loadVerifyState().then((s) => (s ? setState(s) : setError(NETWORK_ERROR)));
  }, []);
  useFocusEffect(load);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <BackButton label="Back" />
        <Text style={styles.title} accessibilityRole="header">Verify you&apos;re a student</Text>
        {error ? <Text style={styles.note}>{error}</Text> : !state ? <Placeholder label="Loading" /> : <Status state={state} onSent={load} />}
      </ScrollView>
    </SafeAreaView>
  );
}

function Status({ state, onSent }: { state: VerifyState; onSent: () => void }) {
  const { tier, latest } = state;
  if (tier >= 1) {
    return (
      <View style={styles.stack}>
        <Text style={styles.body}>You&apos;re a confirmed student. You can sell on SlydThru.</Text>
        <Button label="Sell something" onPress={() => router.navigate("/sell")} />
      </View>
    );
  }
  if (latest?.status === "pending") {
    return <Text style={styles.body}>We have your document. An admin reviews it within 24 hours, then we delete the file.</Text>;
  }
  return (
    <View style={styles.stack}>
      <Text style={styles.note}>
        Upload a student ID or enrollment letter. We&apos;ll review it, then delete the file within 24 hours. We never share it.
      </Text>
      {latest?.status === "rejected" && (
        <View style={styles.box}>
          <Text style={styles.strong}>Your last document wasn&apos;t accepted.</Text>
          {latest.reviewNotes && <Text style={styles.note}>{latest.reviewNotes}</Text>}
        </View>
      )}
      <DocumentForm onSent={onSent} />
    </View>
  );
}

function DocumentForm({ onSent }: { onSent: () => void }) {
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true); setError(null);
    const res = await submitDocument(photos[0]);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    onSent();
  }

  return (
    <View style={styles.stack}>
      <PhotoPicker label="Student ID or enrollment letter" photos={photos} max={1} onChange={setPhotos}
        hint="A clear photo where your name and institution are readable." error={photoError} onError={setPhotoError} />
      <ErrorText>{error}</ErrorText>
      <Button label={busy ? "Sending" : "Submit for review"} disabled={busy || photos.length === 0} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, paddingBottom: 40, gap: 16 },
  stack: { gap: 16 },
  title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.5, color: colors.ink },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 22, color: colors.ink },
  strong: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  note: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
  box: { gap: 4, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, padding: 14 },
});
