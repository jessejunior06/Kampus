import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";

// The §4 device signal for the app (decided by the user 2026-12-21): a random ID made on
// first launch, kept in secure storage. Only its SHA-256 hash ever leaves the phone, at
// sign-up. It identifies this install, not the person or the phone; reinstalling resets it.

const KEY = "kampus.install-id";

export async function installIdHash(): Promise<string> {
  let id = await SecureStore.getItemAsync(KEY);
  if (!id) {
    id = Crypto.randomUUID();
    await SecureStore.setItemAsync(KEY, id);
  }
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `kampus-install:${id}`);
}
