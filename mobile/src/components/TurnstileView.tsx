import { StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { API_BASE } from "~/lib/api";
import { colors } from "~/theme";

const PAGE = `${API_BASE}/turnstile`;

type Props = { onToken: (token: string | null) => void };

/**
 * Cloudflare Turnstile (§4) in a small web view: loads the website's /turnstile page,
 * which posts the token back here. The server verifies it as for the website.
 * Tokens are single-use: remount with a new `key` after each send.
 */
export function TurnstileView({ onToken }: Props) {
  function onMessage(event: WebViewMessageEvent) {
    try {
      const message = JSON.parse(event.nativeEvent.data);
      if (message?.type === "turnstile") onToken(typeof message.token === "string" ? message.token : null);
    } catch {
      onToken(null);
    }
  }
  return (
    <View style={styles.box}>
      <WebView
        source={{ uri: PAGE }}
        onMessage={onMessage}
        onError={() => onToken(null)}
        // SECURITY: the main page may only be SlydThru's /turnstile page. Cloudflare's
        // check also opens hidden frames (its own pages, about:blank); blocking them
        // leaves it spinning forever. The site's CSP frame-src limits those frames.
        originWhitelist={["*"]}
        onShouldStartLoadWithRequest={(req) => !req.isTopFrame || req.url.startsWith(PAGE)}
        setSupportMultipleWindows={false}
        scrollEnabled={false}
        style={styles.web}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { height: 80, overflow: "hidden" },
  web: { backgroundColor: colors.paper },
});
