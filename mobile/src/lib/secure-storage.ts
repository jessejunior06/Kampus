import * as SecureStore from "expo-secure-store";

// The Supabase session lives in the phone's secure storage (Keychain / Keystore).
// Values over ~2 KB aren't reliable there and a session is bigger, so it's split
// into chunks. SECURITY: nothing here is ever logged.

const CHUNK = 1800;
const countKey = (key: string) => `${key}.count`;
const chunkKey = (key: string, i: number) => `${key}.${i}`;
// SecureStore keys allow only letters, digits, ".", "-" and "_".
const safe = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, "_");

export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    const k = safe(key);
    const count = Number(await SecureStore.getItemAsync(countKey(k)));
    if (!count) return null;
    const parts: string[] = [];
    for (let i = 0; i < count; i++) {
      const part = await SecureStore.getItemAsync(chunkKey(k, i));
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join("");
  },
  async setItem(key: string, value: string): Promise<void> {
    const k = safe(key);
    await this.removeItem(key);
    const count = Math.ceil(value.length / CHUNK);
    for (let i = 0; i < count; i++) {
      await SecureStore.setItemAsync(chunkKey(k, i), value.slice(i * CHUNK, (i + 1) * CHUNK));
    }
    await SecureStore.setItemAsync(countKey(k), String(count));
  },
  async removeItem(key: string): Promise<void> {
    const k = safe(key);
    const count = Number(await SecureStore.getItemAsync(countKey(k)));
    for (let i = 0; i < count; i++) await SecureStore.deleteItemAsync(chunkKey(k, i));
    await SecureStore.deleteItemAsync(countKey(k));
  },
};
