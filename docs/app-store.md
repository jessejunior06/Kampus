# SlydThru on the App Store — release checklist (mobile plan phase 6)

What's built in the code, what only you can do, and what to answer in App Store Connect.
Written 2026-12-22.

## Built in phase 6

- **Push for the app.** Migration 32 (`push_tokens`, one row per install, server-only writes,
  own-rows RLS). The server sends every push to browsers (web push) and to the app (Expo), with
  the same wording: who and where, never message or comment text (§10). Settings → Notifications
  turns it on or off for the phone. Logging out, "Log out all devices" and deleting the account
  stop the phone's pushes first.
- **Delete my account in the app** (Apple requires it): Settings → Delete my account, the same
  30-day grace and "Type DELETE to confirm" as the website.

Push can't be tried in Expo Go (Expo SDK 53+ removed remote push from it). It needs a
development build, which needs the accounts below.

## Only you can do these

1. **Apple Developer Program**, US$99 a year: developer.apple.com/programs. Enrol as an
   individual unless you have a registered business.
2. **Expo account** (free): expo.dev. Then, in `mobile/`:
   - `npx eas-cli@latest login`
   - `npx eas-cli@latest init`: links the project and writes `extra.eas.projectId` into
     `app.json`. Push needs this id.
3. **Pick the iPhone bundle ID**: a permanent reverse-domain id such as `com.slydthru.app`.
   It goes in `app.json` as `ios.bundleIdentifier` and can't change after the first upload.
4. **A public server for the website.** The app calls the website's `/api/*` routes. Today that's
   your PC (`192.168.100.64:3000`), which App Store reviewers and other students can't reach.
   Deploy to Railway (§2; not Vercel's free tier; steps in `docs/deploy.md`), then point
   `EXPO_PUBLIC_API_URL` at it for builds. A free `*.up.railway.app` address works until you
   have a domain.
5. **A sending domain for Resend.** In test mode Resend only emails you, so no one else (App
   Review included) gets a sign-in code. Verify a domain in Resend before inviting testers.
6. **App icon and splash.** A 1024×1024 PNG icon with no transparency and no rounded corners
   (Apple rounds them), and the splash mark. The current files in `mobile/assets` are Expo's
   defaults.
7. **First development build** (to test push and the camera on your iPhone):
   - `npx eas-cli@latest device:create` (register your iPhone)
   - `npx eas-cli@latest build --profile development --platform ios`
   - When EAS asks, let it set up push notifications and make an APNs key.
8. **TestFlight**: `npx eas-cli@latest build --profile production --platform ios`, then
   `npx eas-cli@latest submit --platform ios`.

## App Store Connect answers

**Name: SlydThru. Subtitle: "Buy, sell, link up on campus"** (28 of 30 characters).

**Age rating: 17+.** SlydThru is for adults (18+ at onboarding) and has user content and chat.

**App Privacy ("nutrition label").** No tracking, so no App Tracking Transparency prompt.

| Data | Collected | Linked to the user | Used for | Tracking |
|---|---|---|---|---|
| Email address | Yes | Yes | App functionality (sign-in) | No |
| Name | Yes | Yes | App functionality | No |
| Photos | Yes (posts, chat, profile, student ID) | Yes | App functionality | No |
| Other user content (posts, comments, reviews, bio) | Yes | Yes | App functionality | No |
| Messages | Yes | Yes | App functionality | No |
| User ID | Yes | Yes | App functionality | No |
| Device ID (random install ID, hashed) | Yes | Yes | App functionality: fraud prevention | No |
| Crash data (Sentry) | Yes, if Sentry is on | No | App functionality | No |

Not collected: location, phone number, contacts, payment info, browsing history, health,
advertising data (CLAUDE.md §0).

**Review notes to include.**
- Report and block are on every post, profile, comment, review and chat (Guideline 1.2).
- Sign-in is email code only; there's no third-party login, so Sign in with Apple isn't needed.
- No payments: buyers and sellers pay each other outside the app; SlydThru only records handovers.
- Give App Review a test account whose email you can read codes for, and tell them the code
  arrives by email.

## Not in this release

- **Biometric sign-in (passkeys)** needs the app linked to a real domain (Associated Domains plus
  a file on the domain), so it waits for the domain. It stays on the website for now.
- **Download my data** stays on the website (Apple doesn't require it in the app).
- **Android** follows from the same code: Google Play (US$25 once) plus a Firebase project for push
  (`google-services.json`, FCM key uploaded with `eas credentials`).
