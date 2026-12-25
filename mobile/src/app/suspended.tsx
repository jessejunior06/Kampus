import { useEffect, useState } from "react";
import { Text, StyleSheet } from "react-native";
import { Button } from "~/components/Button";
import { Screen } from "~/components/Screen";
import { SignOutButton } from "~/components/SignOutButton";
import { ErrorText, TextField } from "~/components/TextField";
import { loadAccount } from "~/lib/account";
import { postJson } from "~/lib/api";
import { colors, fonts } from "~/theme";

const MAX_LENGTH = 2000;
const COPY: Record<string, { title: string; body: string }> = {
  suspended: {
    title: "Your account is on hold",
    body: "An admin is reviewing it. Until then you can't post, message or buy. If you think this is a mistake, tell us why.",
  },
  banned: { title: "Your account has been banned", body: "You can no longer use SlydThru with this account." },
};

/** §4: where held accounts land, with the appeal box for suspended ones. */
export default function Suspended() {
  const [status, setStatus] = useState("suspended");
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadAccount().then((s) => s.kind === "ready" && s.account.status && setStatus(s.account.status));
  }, []);

  async function appeal() {
    setBusy(true);
    setError(null);
    const res = await postJson("/api/appeal", { text: text.trim() });
    setBusy(false);
    if (res.ok) setSent(true);
    else setError(res.error);
  }

  const copy = COPY[status] ?? COPY.suspended;
  return (
    <Screen title={copy.title} sub={copy.body}>
      {status === "suspended" && (sent
        ? <Text style={styles.done}>Appeal sent. An admin will read it with your account review.</Text>
        : <>
            <TextField label="Your appeal" hint={`${text.length}/${MAX_LENGTH}`} value={text} onChangeText={setText}
              multiline maxLength={MAX_LENGTH} />
            <ErrorText>{error}</ErrorText>
            <Button label={busy ? "Sending" : "Send appeal"} disabled={busy || !text.trim()} onPress={appeal} />
          </>)}
      <SignOutButton />
    </Screen>
  );
}

const styles = StyleSheet.create({ done: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink } });
