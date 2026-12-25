# SlydThru mobile app — plan for approval

React Native + Expo, iOS and Android from one codebase, in this repo under `mobile/`
(CLAUDE.md §2, decided by the user 2026-12-21). Nothing here is built until this plan is approved.

## Decisions already made (2026-12-21)

| Question | Decision |
|---|---|
| Framework | React Native + Expo, TypeScript, in `mobile/` |
| Bot check at sign-up and login | Cloudflare Turnstile in a small in-app web view, verified by the server exactly as on the website |
| Device signal (§4) | A random install ID made on first launch, kept in the phone's secure storage; only its SHA-256 hash is sent at sign-up. Same rule as the website: 1 ok, 2 watch, 3+ flag and suspend for admin review, never a ban |
| First store | iPhone (App Store) first, Android from the same code after |
| Builds and signing | Expo EAS Build (no Mac needed) |

## What stays the same

- **Supabase, all 31 migrations, RLS, triggers and limits.** The app is just another client; every rule the website relies on is enforced in the database or the API, so it applies to the app automatically.
- **The website.** It stays for shared post links and desktop.
- **The API routes** (`/api/*`). The app calls the same routes as the website, so photo scanning, rate limits and push all keep working.
- **The design system (§8).** Same colours, the same three fonts (loaded with `expo-font`), border-not-shadow, pill buttons, PriceTag, voice rules. `/style` stays the one design reference; the app copies it.
- **Security rules (§10).** The service-role key never goes in the app. No logging of messages, codes or tokens.

## What changes on the server (needs care)

1. **Sign-in by token.** The website keeps the session in an httpOnly cookie; apps don't use cookies. The app signs in with Supabase email OTP, keeps the session in the phone's secure storage (`expo-secure-store`), and sends `Authorization: Bearer <access token>` with each API call.
   - `getAccount()`, `guardSession()` and `createUserClient()` accept either the cookie or a bearer token, never both, and verify the token with Supabase on every request.
   - The Origin check (§10 CSRF) stays for cookie requests. Bearer requests don't need it: a browser never attaches the token by itself, so CSRF doesn't apply. Tests cover both paths.
   - Short access tokens and rotating refresh tokens, as on the website. "Log out all devices" signs the app out too.
2. **Turnstile for the app.** The sign-up and login routes accept the Turnstile token from the in-app web view; server verification is unchanged.
3. **Install ID.** The fingerprint route accepts the hashed install ID in the same `device_fingerprints` table and `check_fingerprint` RPC. No new table.
4. **Push through Expo.** A new `push_tokens` table (migration 32: one row per app install, own-rows RLS, server-only writes, like `push_subscriptions`). `src/lib/push` sends to both web push and Expo push. Same wording rules: never message or comment text.

## Repo layout

```
mobile/                 Expo app (expo-router for screens)
  app/                  screens, one file per route, mirroring the website's pages
  components/           native versions of the §8 components (PriceTag, Button, PostCard…)
  lib/api.ts            calls /api/* with the bearer token
  lib/session.ts        Supabase session in secure storage
src/lib/…               shared rules reused by the app: post input checks, sale and board
                        labels, budget labels, username rules, notification and push wording
```

Only pure TypeScript with no web or server imports is shared. Nothing from `src/lib/supabase/admin` or any server-only file is reachable from `mobile/`; a test checks this.

## Build order

Each phase is its own commit, reviewed by you before the next starts.

| Phase | What | Rough time |
|---|---|---|
| 0. Foundations | Expo app in `mobile/`, fonts and tokens, shared code wiring, EAS config, API client. Server: bearer-token sign-in with tests | 1 week |
| 1. Sign in | Email code, Turnstile web view, onboarding (name, @username, campus, 18+), install ID, suspended screen | 1 week |
| 2. Browse | Home (Fresh, Friends, Popular, Near me), Explore with People, post page, profiles, likes, saves, comments, report and block | 1–2 weeks |
| 3. Chats | Requests and chats, the chat screen with replies, reactions, Seen and typing (polling every 3s, as on the website), photos | 1–2 weeks |
| 4. Posting | Sell with camera and gallery (photos still scanned by the server), Looking for, the noticeboard, Sold / Reserved, editing | 1 week |
| 5. The rest | Notifications, alerts, add friends and suggestions, settings, verify (student ID upload), QR handover with the camera, receipts and reviews | 1–2 weeks |
| 6. Push and release | Expo push (migration 32), app icon and splash, privacy labels, in-app account deletion (Apple requires it), TestFlight, App Store review | 1–2 weeks |

**Total:** roughly 8–11 weeks of work for iPhone, then Android needs mostly store setup and testing (about 1 week).

## Costs and accounts you'll need

- **Apple Developer Program:** US$99 a year, needed before TestFlight (phase 6; useful from phase 1 to test on your iPhone).
- **Expo account:** free; EAS Build's free tier allows a limited number of builds a month.
- **Google Play:** US$25 once, when Android follows.
- To test during development, the free **Expo Go** app on your phone runs the app from your PC, no Mac and no Apple account needed, until features need a real build (push, camera permissions).

## What the stores require (handled in phase 6)

- In-app account deletion (Apple). SlydThru already has "Delete my account"; the app needs the same screen.
- Privacy labels: email, name, photos, messages, user content, and the install ID marked "fraud prevention, not tracking". No tracking, so no tracking prompt.
- The 18+ rule stays: rated 17+ on the App Store (user content and chat).
- Report and block on every post, profile and chat (already in the design).
- No "Sign in with Apple" needed: SlydThru offers no third-party login (§0).

## Not in this plan

- No change to the website's features.
- No payments, location, phone numbers or anything else §0 forbids.
- Link previews and the install prompt stay as they were (not now).
