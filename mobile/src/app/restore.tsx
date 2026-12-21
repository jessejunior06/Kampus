import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Button } from "~/components/Button";
import { Screen } from "~/components/Screen";
import { SignOutButton } from "~/components/SignOutButton";
import { ErrorText } from "~/components/TextField";
import { loadAccount, screenFor } from "~/lib/account";
import { postJson } from "~/lib/api";
import { restoreDeadline } from "@/lib/account/deletion";

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** An account in its 30-day deletion grace (§9 "Delete my account"). */
export default function Restore() {
  const [deadline, setDeadline] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadAccount().then((s) => {
      const requested = s.kind === "ready" ? s.account.deletionRequestedAt : null;
      if (requested) setDeadline(DATE.format(restoreDeadline(requested)));
    });
  }, []);

  async function restore() {
    setBusy(true);
    setError(null);
    const res = await postJson<{ next: string }>("/api/account/restore", {});
    setBusy(false);
    if (!res.ok) return setError(res.error);
    router.replace(screenFor(res.data.next));
  }

  return (
    <Screen title="Your account is being deleted"
      sub={deadline
        ? `Nobody can see your profile or posts. Everything is deleted for good on ${deadline}. Restore it before then to carry on where you left off.`
        : "Nobody can see your profile or posts."}>
      <ErrorText>{error}</ErrorText>
      <Button label={busy ? "Restoring" : "Restore my account"} disabled={busy} onPress={restore} />
      <SignOutButton />
    </Screen>
  );
}
