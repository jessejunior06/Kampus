import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Button } from "~/components/Button";
import { ChoiceList } from "~/components/ChoiceList";
import { Screen } from "~/components/Screen";
import { ErrorText, TextField } from "~/components/TextField";
import { NETWORK_ERROR, postJson } from "~/lib/api";
import { toIsoDate } from "~/lib/dates";
import { installIdHash } from "~/lib/install-id";
import { supabase } from "~/lib/supabase";
import { checkUsername, USERNAME_HINT } from "@/lib/profile/username";
import { checkAge } from "@/lib/signup/age";

type Campus = { id: string; name: string };

/** §12 task 4: display name, @username, campus, 18+ check, device signal (install ID). */
export default function Onboarding() {
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [campusId, setCampusId] = useState("");
  const [dob, setDob] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.from("campuses").select("id, name").eq("is_active", true).order("name")
      .then(({ data, error: e }) => (e ? setError(NETWORK_ERROR) : setCampuses(data ?? [])));
  }, []);

  async function submit() {
    const name = checkUsername(username);
    if (!name.ok) return setError(name.error);
    const dateOfBirth = toIsoDate(dob);
    const age = checkAge(dateOfBirth);
    if (!age.ok) return setError(age.error);
    setBusy(true);
    setError(null);
    const visitorId = await installIdHash();
    const res = await postJson<{ status: string }>("/api/auth/complete-signup",
      { displayName: displayName.trim(), username: name.username, campusId, dateOfBirth, visitorId });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    router.replace(res.data.status === "suspended" ? "/suspended" : "/home");
  }

  const ready = displayName.trim().length >= 2 && username.trim() && campusId && dob.trim();

  return (
    <Screen title="Set up your profile" sub="This is how other students will see you.">
      <TextField label="Display name" hint="Use the name on your student ID. We check it when you verify to sell."
        value={displayName} onChangeText={setDisplayName} autoComplete="name" textContentType="name" maxLength={40} />
      <TextField label="Username" hint={USERNAME_HINT} value={username} onChangeText={setUsername}
        autoCapitalize="none" autoCorrect={false} maxLength={20} />
      <ChoiceList label="Campus" choices={campuses.map((c) => ({ id: c.id, label: c.name }))} value={campusId} onChange={setCampusId} />
      <TextField label="Date of birth" hint="DD/MM/YYYY. SlydThru is for students 18 and over. We check it and don't store it."
        value={dob} onChangeText={setDob} keyboardType="numbers-and-punctuation" placeholder="DD/MM/YYYY" maxLength={10} mono />
      <ErrorText>{error}</ErrorText>
      <Button label={busy ? "Setting up" : "Continue"} disabled={busy || !ready} onPress={submit} />
    </Screen>
  );
}
