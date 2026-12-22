import type { Platform, Visibility } from "@/lib/profile/socials";
import { api, postJson } from "./api";
import { photoFile } from "./photo";

// Your own profile. Every rule (the §10 photo pipeline, no contacts in bios, link checks) runs on the server.

export function changeAvatar(uri: string) {
  const form = new FormData();
  form.append("photo", photoFile(uri));
  return api<{ avatarUrl: string }>("/api/profile/avatar", { method: "PUT", body: form });
}
export const removeAvatar = () => api("/api/profile/avatar", { method: "DELETE" });
export const saveBio = (bio: string) => postJson<{ bio: string | null }>("/api/profile/bio", { bio }, "PUT");
export const saveSocial = (platform: Platform, url: string, visibility: Visibility) =>
  postJson<{ url: string | null }>("/api/profile/socials", { platform, url, visibility }, "PUT");
