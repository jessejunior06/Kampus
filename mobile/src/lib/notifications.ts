import { api } from "./api";

export type NotificationItem = {
  id: string; text: string; href: string; time: string; unread: boolean;
  /** Null for notices from SlydThru. */
  actorName: string | null; avatarUrl?: string;
};

/** The newest 50; the server marks them read as it sends them (as the website's page does). */
export const loadNotifications = () => api<{ items: NotificationItem[] }>("/api/notifications");
export const loadBell = () => api<{ unread: number; atHandover: boolean }>("/api/notifications?count=1");
