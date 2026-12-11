"use client";

import { useState } from "react";
import { NETWORK_ERROR, type JsonResult } from "@/lib/post-json";

/** Busy + error state for one settings action. `run` returns the result, or null on failure. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<JsonResult>): Promise<JsonResult | null> {
    setBusy(true);
    setError(null);
    try {
      const res = await fn();
      if (!res.ok) {
        setError(res.data.error ?? NETWORK_ERROR);
        return null;
      }
      return res;
    } catch {
      setError(NETWORK_ERROR);
      return null;
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, setError, run };
}
