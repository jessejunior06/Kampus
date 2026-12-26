import { useState } from "react";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "~/components/Button";
import { Screen } from "~/components/Screen";
import { SegmentedControl } from "~/components/SegmentedControl";
import { ErrorText, TextField } from "~/components/TextField";
import { TurnstileView } from "~/components/TurnstileView";
import { sendCode, verifyCode, type Intent } from "~/lib/sign-in";
import { colors, fonts } from "~/theme";

const MODES = ["Sign in", "Create account"] as const;
type Mode = (typeof MODES)[number];
const intentFor = (mode: Mode): Intent => (mode === "Sign in" ? "login" : "signup");

/** Email, then the emailed code (§4). Same server checks and wording as the website. */
export default function SignIn() {
  const [mode, setMode] = useState<Mode>("Sign in");
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [widget, setWidget] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(address: string) {
    if (!token) return;
    setBusy(true);
    setError(null);
    const res = await sendCode(address, token, intentFor(mode));
    if (res.ok) {
      setSentTo(address.trim());
      setCode("");
    } else setError(res.error);
    // Turnstile tokens are single-use: load a fresh check for the next send.
    setToken(null);
    setWidget((w) => w + 1);
    setBusy(false);
  }

  async function verify() {
    if (!sentTo) return;
    setBusy(true);
    setError(null);
    const res = await verifyCode(sentTo, code);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    router.replace("/");
  }

  const human = <TurnstileView key={widget} onToken={setToken} />;

  if (sentTo) {
    return (
      <Screen title="Check your email"
        sub={mode === "Sign in" ? `If there's an account for ${sentTo}, we've sent it a code.` : `We sent a code to ${sentTo}.`}>
        <TextField label="Code" value={code} onChangeText={setCode} keyboardType="number-pad"
          textContentType="oneTimeCode" autoComplete="one-time-code" maxLength={10} mono style={styles.code} />
        <ErrorText>{error}</ErrorText>
        <Button label={busy ? "Checking" : "Verify"} disabled={busy || code.trim().length < 6} onPress={verify} />
        <View style={styles.again}>
          <Text style={styles.note}>Didn&apos;t get it? Check Promotions or spam, or send a new one.</Text>
          {human}
          <Button label="Send a new code" variant="outline" disabled={busy || !token} onPress={() => send(sentTo)} />
          <Button label="Use a different email" variant="ghost" onPress={() => { setSentTo(null); setError(null); }} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen sub="Slide thru campus.">
      <SegmentedControl options={MODES} value={mode} onChange={setMode} />
      <View style={styles.heading}>
        <Text style={styles.title}>{mode === "Sign in" ? "Sign in" : "Join SlydThru"}</Text>
        <Text style={styles.note}>
          {mode === "Sign in"
            ? "We'll email you a code. No passwords."
            : "Use an email you'll keep after graduation. You'll confirm you're a student before you sell."}
        </Text>
      </View>
      <TextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address"
        autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" maxLength={254} />
      {human}
      <ErrorText>{error}</ErrorText>
      <Button label={busy ? "Sending" : "Send code"} disabled={busy || !token || !email.trim()} onPress={() => send(email)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 6 },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, letterSpacing: -0.5 },
  note: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 22, color: colors.inkSoft },
  code: { textAlign: "center", fontSize: 22, letterSpacing: 8 },
  again: { gap: 12, borderTopWidth: 1, borderStyle: "dashed", borderColor: "rgba(28, 25, 23, 0.15)", paddingTop: 20 },
});
