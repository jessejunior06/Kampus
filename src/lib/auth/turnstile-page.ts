/**
 * The mobile app's human check page (§4, docs/mobile-plan.md): plain HTML with only
 * Cloudflare's script, so the phone's web view shows the box quickly instead of
 * loading the whole website's code first. Each token goes to the app through
 * window.ReactNativeWebView; the server verifies it exactly as for the website.
 * In an ordinary browser there is no bridge, so the token goes nowhere.
 */

// Cloudflare site keys are letters, digits, '_' and '-'. Anything else is dropped,
// so the key can never break out of its HTML attribute.
const SITE_KEY = /^[A-Za-z0-9_-]{1,100}$/;

export function turnstilePageHtml(siteKey: string): string {
  const key = SITE_KEY.test(siteKey) ? siteKey : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Human check · SlydThru</title>
<style>html,body{margin:0;background:#F6F1E7}body{padding:8px 0 0}.cf-turnstile{display:flex;justify-content:center}</style>
<script>
function kampusSend(token){var b=window.ReactNativeWebView;if(b)b.postMessage(JSON.stringify({type:"turnstile",token:token}));}
function kampusToken(token){kampusSend(token);}
function kampusClear(){kampusSend(null);}
</script>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
</head>
<body>
<div class="cf-turnstile" data-sitekey="${key}" data-theme="light" data-callback="kampusToken" data-expired-callback="kampusClear" data-error-callback="kampusClear"></div>
</body>
</html>`;
}
