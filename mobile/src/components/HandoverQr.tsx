import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import QRCode from "react-native-qrcode-svg";
import { formatCode, timeLeft } from "@/lib/handover/input";
import { handoverStatus, newTicket, type Ticket } from "~/lib/handover";
import { colors, fonts, radius } from "~/theme";
import { Button } from "./Button";
import { ErrorText } from "./TextField";

const POLL_MS = 3000;
const TICK_MS = 1000;

/**
 * §9 /handover/new: the buyer's QR, valid 15 minutes, with a 6-digit fallback (§10).
 * The token lives only in this screen's memory. Checks until the seller confirms, then opens the receipt.
 */
export function HandoverQr({ postId }: { postId: string }) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const started = useRef(false);

  const generate = useCallback(async () => {
    setBusy(true); setError(null);
    const res = await newTicket(postId);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setTicket(res.data); setNow(new Date());
  }, [postId]);

  // One code on arrival (the ref stops React's dev double-run making two).
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void generate();
  }, [generate]);

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), TICK_MS);
    return () => clearInterval(tick);
  }, []);

  const remaining = ticket ? timeLeft(ticket.expiresAt, now) : null;
  const live = Boolean(ticket && remaining);

  useEffect(() => {
    if (!ticket || !live) return;
    const poll = setInterval(() => {
      if (AppState.currentState !== "active") return;
      void handoverStatus(ticket.id).then((res) => {
        if (!res.ok || !res.data.confirmedAt) return;
        clearInterval(poll);
        router.replace({ pathname: "/handover/[id]", params: { id: ticket.id } });
      });
    }, POLL_MS);
    return () => clearInterval(poll);
  }, [ticket, live]);

  return (
    <View style={styles.wrap}>
      <View style={styles.box}>
        {ticket && live ? (
          // Dark on white: the most reliable contrast for phone cameras.
          <QRCode value={ticket.token} size={240} color={colors.ink} backgroundColor="#FFFFFF" ecl="M" />
        ) : (
          <Text style={styles.note}>{busy ? "Making your code" : ticket ? "This code expired." : "No code yet."}</Text>
        )}
      </View>
      {ticket && live && (
        <View style={styles.center}>
          <Text style={styles.code} accessibilityLabel={`Code ${ticket.code.split("").join(" ")}`}>{formatCode(ticket.code)}</Text>
          <Text style={styles.note}>No signal? The seller can type this code instead.</Text>
          <Text style={styles.mono}>Expires in {remaining}</Text>
        </View>
      )}
      <ErrorText>{error}</ErrorText>
      <Button label={busy ? "Making a code" : "Regenerate"} variant={live ? "outline" : "primary"} disabled={busy} onPress={generate} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", gap: 18 },
  box: {
    width: 272, height: 272, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card,
    backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", padding: 16,
  },
  center: { alignItems: "center", gap: 4 },
  code: { fontFamily: fonts.mono, fontSize: 28, letterSpacing: 5, color: colors.ink },
  note: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft, textAlign: "center" },
  mono: { fontFamily: fonts.mono, fontSize: 13, color: colors.inkSoft },
});
