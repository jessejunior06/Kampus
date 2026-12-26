# Putting SlydThru online (Railway + slydthru.com)

Written 2026-12-25. The website runs on **Railway** (§2: not Vercel's free tier). The domain
stays registered at GoDaddy, but its DNS moves to **Cloudflare** (free), because GoDaddy can't
point a bare domain like `slydthru.com` at Railway.

What it costs: Railway Hobby, US$5 a month (includes US$5 of usage, enough for the beta).
Cloudflare's free plan, US$0.

**Secrets:** you paste every key into Railway yourself, from your `.env.local`. Never put them
in a chat, a screenshot or a file in the repo.

## 1. Railway: the website (about 15 minutes)

1. Go to railway.com, sign up with your GitHub account, and choose the **Hobby** plan.
2. **New Project → Deploy from GitHub repo →** `jessejunior06/Kampus`. If it asks, let Railway
   see that repo. Rename the service it creates to `web` (click its name).
3. Before the first build finishes, open the service's **Variables** tab → **Raw Editor**, and
   paste these lines, with the values copied from your `.env.local`:

   ```
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   NEXT_PUBLIC_TURNSTILE_SITE_KEY=
   NEXT_PUBLIC_VAPID_PUBLIC_KEY=
   NEXT_PUBLIC_SENTRY_DSN=
   SUPABASE_SERVICE_ROLE_KEY=
   TURNSTILE_SECRET_KEY=
   UPSTASH_REDIS_REST_URL=
   UPSTASH_REDIS_REST_TOKEN=
   SIGHTENGINE_API_USER=
   SIGHTENGINE_API_SECRET=
   VAPID_PRIVATE_KEY=
   VAPID_SUBJECT=
   CRON_SECRET=
   APP_ORIGIN=https://slydthru.com
   ```

   - `APP_ORIGIN` is **not** copied: it's exactly `https://slydthru.com`.
   - `CRON_SECRET`: make a new one for the live site. In a terminal:
     `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - Keep the same VAPID keys as `.env.local`, so push keeps working for browsers that
     already turned it on.
   - The `NEXT_PUBLIC_` values are built into the pages, so after changing one you must
     redeploy (Deployments → ⋯ → Redeploy).
4. **Settings** tab of `web`:
   - Build: leave the build command empty (Railway runs `npm run build`).
   - Deploy → **Custom Start Command**: `npm start`
   - Deploy → **Healthcheck Path**: `/api/health`
   - Networking → **Generate Domain**. You get an address like `web-production-1234.up.railway.app`.
5. Wait for the deploy to turn green, then open `https://<that address>/api/health`. It should say
   `{"ok":true}`. (Signing in won't work on this address: Turnstile only allows the hostnames
   you list in section 4.)

## 2. Railway: the 15-minute cleanup job

Deletes the files the database's background jobs queue (expired chat photos, ID documents,
closed accounts; §11). It calls the website with `CRON_SECRET` and exits.

1. In the same project: **New → GitHub Repo →** `jessejunior06/Kampus` again. Rename it
   `storage-cron`.
2. **Variables** (Raw Editor), exactly as written: these copy the values from `web`:

   ```
   APP_ORIGIN=${{web.APP_ORIGIN}}
   CRON_SECRET=${{web.CRON_SECRET}}
   ```
3. **Settings**:
   - Build → **Custom Build Command**: `node --version` (it needs no build)
   - Deploy → **Custom Start Command**: `node scripts/cron-storage.mjs`
   - Deploy → **Cron Schedule**: `*/15 * * * *`
   - Don't generate a domain for it.
4. It succeeds once the domain in section 3 works. Each run's log says
   `Storage drain: N removed, N failed.` A red run means the site was unreachable or the
   secret didn't match.

## 3. Cloudflare + GoDaddy: the domain (about 10 minutes, then waiting)

1. Sign up at cloudflare.com (free). **Add a domain →** `slydthru.com` → **Free** plan.
2. Cloudflare shows two nameservers, like `ana.ns.cloudflare.com` and `bob.ns.cloudflare.com`.
3. In GoDaddy: **My Products → slydthru.com → DNS → Nameservers → Change nameservers →
   I'll use my own nameservers**, enter Cloudflare's two, save. GoDaddy may warn that this
   moves your DNS away; that's the point.
4. Wait until Cloudflare emails that the domain is active (usually under an hour, up to a day).
5. In Railway, `web` → Settings → Networking → **Custom Domain** → `slydthru.com`. If it
   asks for a port, pick the one it suggests. Railway shows two records: a **CNAME** and a **TXT**.
6. In Cloudflare → slydthru.com → **DNS → Records**, add both, exactly as Railway shows them:
   - CNAME: name `@`, target the `….up.railway.app` value, **Proxy status: DNS only** (grey cloud).
   - TXT: the name and value Railway shows.
7. Railway turns the domain green and sets up https by itself (minutes, up to an hour).

## 4. Let the services accept the new address

- **Cloudflare Turnstile** (dash.cloudflare.com → Turnstile → your widget → Hostnames): add
  `slydthru.com`. Without this, sign-in fails with "Couldn't verify you're human".
- **Supabase** (Authentication → URL Configuration): **Site URL** `https://slydthru.com`, and add
  `https://slydthru.com/**` to Redirect URLs. Keep the localhost ones for development.

## 5. Check it

- `https://slydthru.com/api/health` → `{"ok":true}`
- `https://slydthru.com` → the SlydThru sign-in page with the padlock.
- Sign in with your own email. Until the Resend sending domain is set up (launch step 2),
  codes only reach your own address.
- After 15 minutes, `storage-cron` shows a green run.

Then tell Claude the site is live: next are the sign-in emails (Resend), passkeys on the
domain, and pointing the phone app at `https://slydthru.com`.

## Later, optional

- `www.slydthru.com`: add a Cloudflare redirect rule from `www` to `slydthru.com` (don't serve
  both: the security check compares every form's origin with `APP_ORIGIN`).
- Sentry source maps: add `SENTRY_AUTH_TOKEN` to `web`'s variables.
