"use client";
import { useEffect, useRef, useState } from "react";

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loader: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  loader ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loader = null;
      reject(new Error("turnstile script failed"));
    };
    document.head.appendChild(script);
  });
  return loader;
}

type Props = {
  siteKey: string;
  /** Receives a fresh token, or null when it expires or errors. */
  onToken: (token: string | null) => void;
};

/**
 * Cloudflare Turnstile (§4). Tokens are single-use: remount with a new `key`
 * after each submit to get a fresh one.
 */
export function Turnstile({ siteKey, onToken }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const callback = useRef(onToken);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    callback.current = onToken;
  }, [onToken]);

  useEffect(() => {
    let widgetId: string | undefined;
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !box.current || !window.turnstile) return;
        widgetId = window.turnstile.render(box.current, {
          sitekey: siteKey,
          theme: "light",
          callback: (token: string) => callback.current(token),
          "expired-callback": () => callback.current(null),
          "error-callback": () => callback.current(null),
        });
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      if (widgetId) window.turnstile?.remove(widgetId);
    };
  }, [siteKey]);

  return (
    <div className="min-h-[65px]">
      <div ref={box} />
      {failed && (
        <p role="alert" className="text-sm text-ink-soft">
          Couldn&apos;t load the human check. Check your connection and reload.
        </p>
      )}
    </div>
  );
}
