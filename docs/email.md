# Sign-in emails from slydthru.com (Resend + Supabase)

Status: written 2026-12-25. None of this needs Railway; it works for the phone app and for
localhost as soon as it's done.

Why: until Resend has a verified domain, it only delivers to the owner's own address, so no
one else can get a sign-in code (`scripts/dev-otp.mjs` exists for that). After this, codes come
from `no-reply@slydthru.com` to anyone, in SlydThru's own email.

Do these in order. Section 1 must be finished before section 2: once the nameservers move,
Cloudflare answers for slydthru.com, and any record added at GoDaddy is ignored.

## 1. Move the domain's DNS to Cloudflare

Section 3, steps 1–4 of `docs/deploy.md` (Cloudflare account, Free plan, nameservers at
GoDaddy). Also: if GoDaddy shows **DNSSEC** as on for slydthru.com, turn it off first. Stop
after step 4; steps 5–7 need Railway.

## 2. Verify slydthru.com in Resend

1. resend.com → **Domains → Add Domain** → `slydthru.com`, region **Ireland (eu-west-1)**
   (closest to Ghana).
2. Resend lists DNS records (a DKIM TXT on `resend._domainkey` and CNAMEs on `send` and
   `rsend`; older accounts show an MX and a TXT on `send` instead). Use **Auto configure**
   (Cloudflare) to add them, or copy each one into Cloudflare → slydthru.com → **DNS → Records
   → Add record**, **DNS only** (grey cloud). Leave **Enable receiving** off.
3. Press **Verify** in Resend. Minutes, sometimes a few hours. (Done 2026-12-25.)
4. Add a DMARC record in Cloudflare (Gmail and Yahoo expect one): **Add record**, type `TXT`,
   name `_dmarc`, content `v=DMARC1; p=none;`.
5. **API Keys → Create API Key**: name `supabase-smtp`, permission **Sending access**, domain
   `slydthru.com`. Copy it straight into step 3 below; don't paste it in chat or in any file.

## 3. Point Supabase at it

Supabase → **Project Settings → Authentication → SMTP Settings**, custom SMTP on. If it's
already on with Resend, just change the sender and the password.

| Field | Value |
|---|---|
| Sender email | `no-reply@slydthru.com` |
| Sender name | `SlydThru` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | the API key from step 2.5 |

Save. If you had an older Resend key in there, delete that key in Resend afterwards.

## 4. Paste the two emails

Supabase → **Authentication → Emails** (Templates). For each one: set the subject, switch the
body to source/HTML, replace everything with the file's contents, save.

| Template | Subject | File |
|---|---|---|
| **Magic Link** (signing in) | `Your SlydThru sign-in code` | `supabase/templates/sign-in-code.html` |
| **Confirm signup** (new accounts) | `Your code to join SlydThru` | `supabase/templates/new-account-code.html` |

The emails show the code only, with no link: a sign-in email that never asks anyone to
click is harder to fake. They say the code expires in 1 hour, which is Supabase's default.
Check **Authentication → Providers → Email → Email OTP Expiration** says `3600`; if it doesn't,
ask Claude to change the sentence.

## 5. Check it

- Sign in on localhost or in Expo Go with an address that isn't yours (a friend's, with them
  next to you). The code arrives from SlydThru, not in spam.
- In Resend → **Emails**, the message shows as Delivered.
- If it lands in spam, wait a day for the domain to warm up and check the DMARC record exists.
