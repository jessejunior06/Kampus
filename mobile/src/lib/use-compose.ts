import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { loadComposeInfo, type ComposeInfo } from "./posting";

/** Tier, campus, the first-day wait and posts left today; fetched again each time the screen opens. */
export function useCompose() {
  const [info, setInfo] = useState<ComposeInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  useFocusEffect(useCallback(() => {
    void loadComposeInfo().then((res) => (res.ok ? (setInfo(res.data), setError(null)) : setError(res.error)));
  }, []));
  return { info, error };
}
