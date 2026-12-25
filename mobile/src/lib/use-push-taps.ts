import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import { openHref } from "./links";

// While SlydThru is open, still show the banner (quietly): the push says who and where, nothing more.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

function open(response: Notifications.NotificationResponse | null) {
  if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
  const url = response.notification.request.content.data?.url;
  // The server sets url to a SlydThru path (src/lib/push/copy.ts); openHref only opens known screens or SlydThru pages.
  if (typeof url === "string" && url.startsWith("/")) openHref(url);
}

/** Tapping a push opens its screen: on a cold start once the app is ready, and while it runs. */
export function usePushTaps(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    open(Notifications.getLastNotificationResponse());
    Notifications.clearLastNotificationResponse();
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [ready]);
}
