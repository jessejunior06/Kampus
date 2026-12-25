"use client";
// Browser side of passkeys. Uses the platform's own JSON helpers (Chrome 129+,
// Safari 18+, Firefox 119+); older browsers just don't see the option.

type JsonCredential = Record<string, unknown>;

type PkcStatic = typeof PublicKeyCredential & {
  parseCreationOptionsFromJSON?: (json: unknown) => PublicKeyCredentialCreationOptions;
  parseRequestOptionsFromJSON?: (json: unknown) => PublicKeyCredentialRequestOptions;
};

const pkc = (): PkcStatic | null =>
  typeof window !== "undefined" && "PublicKeyCredential" in window ? (window.PublicKeyCredential as PkcStatic) : null;

/** True when this browser can create and use passkeys the way SlydThru asks for them. */
export function supportsPasskeys(): boolean {
  const api = pkc();
  return Boolean(api?.parseCreationOptionsFromJSON && api.parseRequestOptionsFromJSON);
}

function toJson(credential: Credential | null): JsonCredential {
  if (!credential || !("toJSON" in credential)) throw new Error("no credential");
  return (credential as PublicKeyCredential & { toJSON(): JsonCredential }).toJSON();
}

/** Asks the device to make a passkey (Face ID, fingerprint, screen lock). */
export async function createPasskey(options: unknown): Promise<JsonCredential> {
  const api = pkc();
  if (!api?.parseCreationOptionsFromJSON) throw new Error("unsupported");
  const publicKey = api.parseCreationOptionsFromJSON(options);
  return toJson(await navigator.credentials.create({ publicKey }));
}

/** Asks the device to sign in with a passkey. */
export async function getPasskey(options: unknown): Promise<JsonCredential> {
  const api = pkc();
  if (!api?.parseRequestOptionsFromJSON) throw new Error("unsupported");
  const publicKey = api.parseRequestOptionsFromJSON(options);
  return toJson(await navigator.credentials.get({ publicKey }));
}

/** The person closed the prompt or it timed out: not worth an error message. */
export function wasCancelled(err: unknown): boolean {
  return err instanceof DOMException && (err.name === "NotAllowedError" || err.name === "AbortError");
}
