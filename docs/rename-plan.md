# Rename plan: Kampus → SlydThru

Status: **in progress (2026-12-25).** The user owns slydthru.com and will buy slydthru.app later.
Written 2026-12-25. The name appears in 238 lines across 143 files.

## 0. Before any code changes (only the user can do these)

- [ ] Buy **slydthru.com** and **slydthru.app** (optionally **slydethru.com** to catch the misspelling).
- [ ] Say the name to a few friends; ask what they think the app does.
- [ ] Answer the open questions in §6.

## 1. What changes: everything people see

| Area | Files | Change |
|---|---|---|
| Spec | `CLAUDE.md` | Product name throughout, plus a dated decision line. §9's fixed copy keeps its wording with the new name ("SlydThru can't refund money sent outside the app") |
| Wordmark | website wordmark component, `mobile/src/components/Screen.tsx`, `mobile/src/components/HomeHeader.tsx`, `mobile/src/components/LaunchMark.tsx` | **One line** (decided 2026-12-25, variation 1): "SlydThru ." with the orange dot, same as today's "Kampus ." style. The launch mark keeps its current animation with the new word |
| App icon | `mobile/assets/icon.png`, Android adaptive icon images, `src/app/icon` / favicon and PWA icons in `public/` | **"ST." monogram** (decided 2026-12-25): ink "ST", orange dot, on paper (#F6F1E7). 1024×1024 PNG with no transparency for iOS; drawn as SVG first so every size comes from one source |
| Website metadata | `src/app/layout.tsx`, `src/app/manifest.ts`, `public/sw.js` | Title, PWA name and short name, push notification titles |
| Legal pages | `src/app/terms/page.tsx`, `src/app/privacy/page.tsx` | Product name; contact details once the domain exists |
| UI copy | about 50 files under `src/app`, `src/components`, `src/lib`, `mobile/src` | Every user-facing "Kampus" (errors such as "Couldn't reach Kampus", banners, intro, notifications "From Kampus") |
| Two-factor label | `src/app/api/auth/mfa/route.ts`, `src/app/api/admin/mfa/route.ts`, `mobile/src/lib/settings.ts` | What shows in authenticator apps: "SlydThru", "SlydThru admin" |
| Data download | `src/app/api/account/export/route.ts`, `src/lib/account/export-zip.ts` + test | `slydthru-data-YYYY-MM-DD.zip` |
| App config | `mobile/app.json` | `name` "SlydThru", `slug` "slydthru" (before `eas init`), `scheme` "slydthru" |
| Permission text | `mobile/app.json` | Camera and photo sentences |
| Reserved usernames | new migration 33, `src/lib/profile/username.ts` + tests | Add `slydthru`, `slydethru`, `slidethru` (keep `kampus` reserved so nobody can impersonate the old name) |
| Docs | `docs/app-store.md`, `docs/mobile-plan.md`, `.env.example` | Name, domains, review notes |
| Taglines | website home and sign-in, `src/app/layout.tsx` description, `docs/app-store.md` | "Slide thru campus." as the brand line; "Buy, sell, link up on campus" as the App Store subtitle |
| Test fixtures | origin and Sentry-scrub tests using `kampus.app` | Switch to `slydthru.app` (cosmetic) |

## 2. What stays: internal names nobody sees, where changing them would break things

| Keep | Why |
|---|---|
| `kampus.install-id` key and the `kampus-install:` hash salt (`mobile/src/lib/install-id.ts`) | Changing either gives every install a new device signal (§4), so existing accounts would look like new devices |
| Other phone storage keys (`kampus.push-token`, `kampus.recent-searches`, `kampus.draft.*`, `kampus.intro-seen`) and the website's `kampus.push.dismissed` | Changing them loses push registrations and saved state for no visible gain |
| Redis prefixes (`kampus:` in `rate-limit.ts`, `typing.ts`) | Would reset every rate-limit counter |
| Cron job names `kampus-frequent`, `kampus-daily` | Live in an applied migration; renaming needs unscheduling and rescheduling for no visible gain |
| Old migration files | Never edited (they're history); comments still say Kampus |
| Turnstile callback names, package names, `.claude/launch.json`, Sentry org slug | Internal only |
| Local folder `C:\Kampus` | Moving it breaks paths in tools and sessions; nobody sees it |

## 3. Order of work (one commit, reviewed by the user)

1. `CLAUDE.md`: rename and record the decision.
2. Migration 33: reserved usernames (test first, then apply in the Supabase SQL Editor).
3. Website: wordmark, metadata, manifest, legal pages, UI copy, 2FA labels, download name, push titles.
4. App: `app.json`, wordmark, launch mark, intro, UI copy, 2FA label.
5. Docs and test fixtures.
6. Checks (§4).
7. One commit, `feat: rename Kampus to SlydThru`, after the user reviews it.

## 4. How it's checked

- `git grep -i kampus` returns only the §2 keep-list and old migrations.
- Website: all tests, `tsc`, `eslint`. App: `tsc`, `expo lint`, the shared-code test.
- App bundle scanned for secrets, as before every commit.
- Screens looked at on the phone: launch mark (the longer word must fit), intro, sign-in, Home header, Settings.
- Website looked at in the browser: home, sign-in, terms, privacy, the installed PWA name.

## 5. After the code (outside the repo, user's accounts)

- **Supabase:** Auth email templates (sign-in code emails), Site URL and redirect URLs once the site is live; project name (cosmetic).
- **Resend:** verify the sending domain `slydthru.com`; sender like `codes@slydthru.com`.
- **Cloudflare Turnstile:** add the new domain to the widget's allowed hostnames.
- **Expo / Apple:** `eas init` with slug `slydthru`; bundle ID such as `com.slydthru.app` (not set yet, so no migration is needed).
- **Passkeys:** set up on the production domain only; none exist on a real domain yet, so nothing is lost.
- **GitHub repo name:** optional; GitHub redirects the old URL.
- Test accounts with two-factor keep "Kampus" in their authenticator app until they turn it off and on again.

## 6. Open questions for the user

1. ~~Capitals~~ **Decided 2026-12-25: "SlydThru"** (capital S and T). Domains, usernames, slug and scheme stay lowercase: `slydthru`.
2. ~~Wordmark~~ **Decided 2026-12-25:** one-line wordmark "SlydThru ." (variation 1, the stacked version was dropped); app icon is the "ST." monogram on paper.
3. ~~Tagline~~ **Decided 2026-12-25:** brand line **"Slide thru campus."** (website, under the wordmark where there is room, social media); App Store subtitle **"Buy, sell, link up on campus"** (28 of 30 characters).
4. Rename the GitHub repo too, or leave it?
