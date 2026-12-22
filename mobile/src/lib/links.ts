import { Linking } from "react-native";
import { router } from "expo-router";
import { API_BASE } from "./api";

// Notifications and alerts carry the website's paths (src/lib/notifications/view.ts).
// This opens the matching app screen, or the website for pages the app doesn't have.

const ID = "([0-9a-zA-Z-]{1,64})";
const ROUTES: [RegExp, (id: string) => void][] = [
  [new RegExp(`^/posts/${ID}$`), (id) => router.push({ pathname: "/posts/[id]", params: { id } })],
  [new RegExp(`^/profile/${ID}$`), (id) => router.push({ pathname: "/profile/[id]", params: { id } })],
  [new RegExp(`^/chats/${ID}$`), (id) => router.push({ pathname: "/chats/[id]", params: { id } })],
  [new RegExp(`^/handover/${ID}$`), (id) => router.push({ pathname: "/handover/[id]", params: { id } })],
];
const PLAIN: Record<string, () => void> = {
  "/add": () => router.push("/add"),
  "/create": () => router.navigate("/sell"),
  "/verify": () => router.push("/verify"),
  "/profile/alerts": () => router.push("/profile/alerts"),
  "/notifications": () => router.push("/notifications"),
  "/chats": () => router.navigate("/chats"),
  "/profile": () => router.navigate("/profile"),
  "/": () => router.navigate("/home"),
};

/** Opens a website path in the app. Explore searches keep their filters. */
export function openHref(href: string) {
  const [path, query = ""] = href.split("?");
  if (path === "/explore") {
    const params = Object.fromEntries(new URLSearchParams(query));
    return router.navigate({ pathname: "/explore", params });
  }
  if (path === "/profile/alerts" || path === "/verify") return PLAIN[path]();
  for (const [pattern, go] of ROUTES) {
    const match = pattern.exec(path);
    if (match) return go(match[1]);
  }
  if (PLAIN[path]) return PLAIN[path]();
  // Terms, privacy and anything else: the website. Only our own site, only a plain path.
  if (/^\/[a-z0-9/-]*$/.test(path)) void Linking.openURL(`${API_BASE}${path}`);
}
