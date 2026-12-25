import { ImpactFeedbackStyle, NotificationFeedbackType, impactAsync, notificationAsync } from "expo-haptics";

// A light tap when something you did lands (decided by the user 2026-12-25): like, save,
// send, and a confirmed handover. Phones without haptics just ignore it.

export function tap(): void {
  void impactAsync(ImpactFeedbackStyle.Light).catch(() => {});
}

export function success(): void {
  void notificationAsync(NotificationFeedbackType.Success).catch(() => {});
}
