import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { loadSettings, type Settings } from "./settings";

/** Username lock, two-factor and devices from /api/settings, reloaded on focus. */
export function useSettings() {
  const [data, setData] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    void loadSettings().then((res) => (res.ok ? setData(res.data) : setError(res.error)));
  }, []);
  useFocusEffect(reload);
  return { data, error, reload };
}
