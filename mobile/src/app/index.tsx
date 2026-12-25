import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Button } from "~/components/Button";
import { LaunchMark } from "~/components/LaunchMark";
import { Screen } from "~/components/Screen";
import { loadAccount, screenFor, type AccountState } from "~/lib/account";
import { introSeen } from "~/lib/local-store";
import { isConfigured } from "~/lib/supabase";

function go(state: AccountState): void {
  // First launch on this phone: the intro, then sign-in.
  if (state.kind === "signed-out") void introSeen().then((seen) => router.replace(seen ? "/sign-in" : "/intro"));
  else if (state.kind === "second-factor") router.replace("/two-factor");
  else if (state.kind === "ready") router.replace(screenFor(state.account.next));
}

/**
 * The front door: plays the launch mark while the account loads, then sends everyone to
 * the screen their account belongs on. The mark adds no wait of its own beyond its ~1s run.
 */
export default function Gate() {
  const [state, setState] = useState<AccountState | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (isConfigured) void loadAccount().then(setState);
  }, []);

  useEffect(() => {
    if (shown && state) go(state);
  }, [shown, state]);

  function retry() {
    setState(null);
    void loadAccount().then(setState);
  }

  if (!isConfigured) {
    return (
      <Screen title="Not connected" sub="Add the Supabase settings and the API address in mobile/.env.local." />
    );
  }
  if (shown && state?.kind === "error") {
    return (
      <Screen title="Couldn't load SlydThru" sub={state.error}>
        <Button label="Try again" onPress={retry} />
      </Screen>
    );
  }
  return <LaunchMark onDone={() => setShown(true)} />;
}
