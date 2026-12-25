// Browser-side push steps, shared by the /chats card and Log out.

const SW_PATH = "/sw.js";
const SUBSCRIBE_URL = "/api/push/subscribe";

/** VAPID public keys are base64url; PushManager wants the raw bytes. */
export function applicationServerKey(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** iPhones and iPads only allow web push once SlydThru is on the Home Screen. */
export function needsHomeScreen(userAgent: string, standalone: boolean): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) && !standalone;
}

export function pushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration(SW_PATH);
  return reg ? reg.pushManager.getSubscription() : null;
}

export type TurnOnResult = "on" | "blocked" | "failed";

/** Asks permission, subscribes this browser and saves it on the server. */
export async function turnOnPush(publicKey: string): Promise<TurnOnResult> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "blocked" : "failed";
  const reg = await navigator.serviceWorker.register(SW_PATH);
  await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationServerKey(publicKey) });
  const res = await fetch(SUBSCRIBE_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(sub.toJSON()),
  });
  if (res.ok) return "on";
  await sub.unsubscribe();
  return "failed";
}

/** Stops pushes to this browser. Never throws: log out must still work. */
export async function turnOffPush(): Promise<void> {
  try {
    if (!pushSupported()) return;
    const sub = await currentSubscription();
    if (!sub) return;
    await fetch(SUBSCRIBE_URL, {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    });
    await sub.unsubscribe();
  } catch {
    // Nothing to do: the server forgets the device when the push service says it's gone.
  }
}
