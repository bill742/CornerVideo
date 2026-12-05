import { useCallback, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { ShouldStartLoadRequest } from "react-native-webview/lib/WebViewTypes";
import { BRAND } from "@moviewatchlist/shared";

import { useBrand } from "@/lib/theme";

const SITE_KEY = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY;

/** Turnstile's "flexible" widget is 65pt tall; a little room for its border. */
const WIDGET_HEIGHT = 70;

type WidgetMessage =
  | { type: "token"; token: string }
  | { type: "expired" }
  | { type: "interactive" }
  | { type: "settled" };

/**
 * The widget page. It's loaded with the site's URL as its base, so Turnstile
 * sees the cornervideo.app hostname its site key is registered for.
 */
function widgetHtml(siteKey: string, action: string, theme: "dark" | "light") {
  const options = JSON.stringify({ action, sitekey: siteKey, theme });
  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>html, body { margin: 0; background: transparent; }</style>
<script>
  function post(message) {
    window.ReactNativeWebView.postMessage(JSON.stringify(message));
  }
  function onTurnstileLoad() {
    var widget = turnstile.render("#widget", Object.assign(${options}, {
      appearance: "interaction-only",
      size: "flexible",
      callback: function (token) { post({ type: "token", token: token }); },
      "expired-callback": function () { post({ type: "expired" }); },
      "before-interactive-callback": function () { post({ type: "interactive" }); },
      "after-interactive-callback": function () { post({ type: "settled" }); },
    }));
    window.resetWidget = function () { turnstile.reset(widget); };
  }
</script>
<!-- No integrity hash: Cloudflare updates api.js in place. -->
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileLoad" async defer></script>
</head>
<body><div id="widget"></div></body>
</html>`;
}

function parseMessage(data: string): WidgetMessage | null {
  try {
    return JSON.parse(data) as WidgetMessage;
  } catch {
    return null;
  }
}

/**
 * Cloudflare Turnstile for an auth screen, in a WebView (Turnstile has no
 * native SDK). Render `element` on the screen and pass `consume()` to the auth
 * call as its captchaToken.
 *
 * The widget stays hidden unless Cloudflare needs the member to tick a box.
 * Without EXPO_PUBLIC_TURNSTILE_SITE_KEY there's no widget and `consume()`
 * returns undefined, which Supabase accepts until CAPTCHA protection is on.
 */
function useTurnstile(action: string) {
  const { scheme } = useBrand();
  const webView = useRef<WebView>(null);
  const token = useRef<string | undefined>(undefined);
  const [interactive, setInteractive] = useState(false);

  const html = useMemo(
    () => (SITE_KEY ? widgetHtml(SITE_KEY, action, scheme) : null),
    [action, scheme],
  );

  const onMessage = useCallback((event: WebViewMessageEvent) => {
    const message = parseMessage(event.nativeEvent.data);
    if (message?.type === "token") token.current = message.token;
    if (message?.type === "expired") token.current = undefined;
    if (message?.type === "interactive") setInteractive(true);
    if (message?.type === "settled") setInteractive(false);
  }, []);

  /**
   * The current token, for one auth call. Tokens work once, so this starts
   * the widget on a fresh one for the next attempt.
   */
  const consume = useCallback(() => {
    const current = token.current;
    token.current = undefined;
    webView.current?.injectJavaScript(
      "window.resetWidget && window.resetWidget(); true;",
    );
    return current;
  }, []);

  // Turnstile's own links (privacy, help) open in the browser, not in place
  // of the widget. Its challenge frames load normally.
  const onShouldStartLoadWithRequest = useCallback(
    (request: ShouldStartLoadRequest) => {
      if (request.isTopFrame === false) return true;
      if (request.url.startsWith("about:")) return true;
      if (request.url.startsWith(BRAND.url)) return true;
      WebBrowser.openBrowserAsync(request.url).catch(() => {});
      return false;
    },
    [],
  );

  const element = html ? (
    <View
      // Collapsed until Cloudflare asks for a tick; the widget keeps working
      // out of sight.
      style={{ height: interactive ? WIDGET_HEIGHT : 0, overflow: "hidden" }}
    >
      <WebView
        domStorageEnabled
        onLoadStart={() => {
          // A new page (e.g. after a theme change) means a new widget.
          token.current = undefined;
        }}
        onMessage={onMessage}
        onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
        originWhitelist={["*"]}
        ref={webView}
        scrollEnabled={false}
        source={{ baseUrl: BRAND.url, html }}
        style={{ backgroundColor: "transparent", height: WIDGET_HEIGHT }}
      />
    </View>
  ) : null;

  return { consume, element };
}

export { useTurnstile };
