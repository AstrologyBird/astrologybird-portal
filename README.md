# AstrologyBird portal

The account portal for **app.astrologybird.com**. The marketing site stays on Framer
(astrologybird.com); this app is where visitors calculate charts and, later, keep
their account, saved charts, the monthly e-mail (weekly recap for members), readings and After Dark videos.

English lives at `/`, Dutch at `/nl`.

## What is here (phase 1)

- Free birth chart without an account: date, time (or "unknown"), place search,
  Placidus or Whole Sign houses.
- Chart wheel, Big Three, positions, aspects, elements/modalities, house cusps.
- The last input is remembered in the visitor's own browser only.

## Structure

| Folder | What |
| --- | --- |
| `app/` | Next.js pages (`[lang]`) and API routes that forward to the chart engine |
| `components/` | Form, place search, chart wheel |
| `lib/` | Translations (EN/NL), types, glyphs |

Calculations come from the separate, public
[astrologybird-chart-engine](https://github.com/AstrologyBird/astrologybird-chart-engine)
(Swiss Ephemeris, AGPL-3.0). The portal only talks to it over HTTP, so this repository stays private.

## Run locally

```bash
git clone https://github.com/AstrologyBird/astrologybird-chart-engine ../astrologybird-chart-engine
npm install && npm --prefix ../astrologybird-chart-engine install
npm run engine            # http://localhost:8787
cp .env.example .env.local
npm run dev               # http://localhost:3000 and /nl
npm run test:engine
```

## Environment

See `.env.example`. `CHART_ENGINE_URL` points to the engine; `NEXT_PUBLIC_WAITLIST_URL`
is where "Create your free account" goes until accounts exist (phase 3, Supabase).

## Accounts (phase 3)

Supabase (project `bjcseowrzyhylhjtozih`, EU) handles sign-in by e-mail link and stores
`profiles` (own birth data, language, digest opt-in) and `people` (saved partners, family,
friends). Row Level Security lets each account read and change only its own rows. The schema
is in `supabase/migrations/`.

- `/login` sends the magic link, `/auth/callback` signs the user in, `/account` shows the profile and people.
- "Save to my account" on a chart stores the person; guests are sent to sign in first and the chart is saved afterwards.
- `/?me=1`, `/?person=<id>` and `/relationship?a=me&b=<id>` open saved charts.
- `NEXT_PUBLIC_ACCOUNTS_OPEN=true` switches the sign-up buttons from the waitlist to `/login`.
  Keep it off in production until a custom SMTP sender is set in Supabase (the built-in
  sender only mails project members and is rate limited).

Supabase settings (Authentication → URL Configuration): Site URL `https://app.astrologybird.com`;
redirect URLs `https://app.astrologybird.com/**`, `https://*-astrology-bird.vercel.app/**`, `http://localhost:3000/**`.

## Your Constellation (branch `feature/constellation-learn`)

- `/constellation`: the user and their saved people as one sky. Lines show synastry between everyone
  (gold = flow, red = friction, dashed red over gold = both). Lines a slow planet touches this week pulse.
  Group composite (circular mean of each point) for any selection; download as PNG. Free accounts see
  5 people (`FREE_CONSTELLATION`), members see everyone. Logic in `lib/constellation.ts`.
- `/tap/<card>`: landing page for the chip / QR code in the physical deck; links to Ask the Bird.
- `/preview/constellation`: local design preview with sample people (404 in production).
- Schema: `supabase/migrations/20261107100000_reader_directory.sql` (applied 2026-11-11): reader directory tables for marketplace phase 1.
- Card art for the web: `public/cards/*.jpg` (360 px wide, made from the deck PNGs).

## The 11pm Club chat

- `/club`: chat between signed-in people in four rooms (`ROOMS` in `lib/lounge.ts`). First visit asks for a room name,
  an optional sign, 18+ and the house rules. Others only ever see that name, the sign and the messages: no real name,
  e-mail, birth data or user ids leave the server.
- Free accounts get a guest pass: `LOUNGE_FREE_MINUTES` (default 10), given once per account, or every day with
  `LOUNGE_FREE_RESET=daily`. Time counts only while the page is open and visible (each 4-second poll adds the time
  since the last one, gaps over 20 s count as away). Members (`memberships`, see below) have no clock.
- Safety: no links, e-mail, phone numbers or social handles in messages; 1 message per 3 s, 20 per 5 min; report
  (reason list) and block (both ways invisible). Three reports, or one "might be under 18", hide a message for
  everyone. Every report is mailed to `LOUNGE_REPORTS_TO` (default info@astrologybird.com) via Resend.
  To keep someone out: set `banned_at` on their row in `lounge_members`.
- House rules (`lib/moderation.ts`): each message is checked by Claude (`MODERATION_MODEL`, default `claude-sonnet-5-6`)
  before it is posted. Hate, threats/bullying, sexual content, drugs/illegal trade, ads/scams or someone else's private details:
  blocked, stored in `lounge_strikes`, mailed to `LOUNGE_REPORTS_TO`. Strike 1 is a warning. Strike 2 removes the person from the
  chat at once (`banned_at`), and the mail carries a signed link (`/api/lounge/moderate`, 14 days) that stops their Stripe
  subscription at the end of the paid period. The membership only stops when AstrologyBird clicks it. A message where someone says
  they are not safe gets no strike: it is posted, the writer sees 113 / findahelpline.com, and AstrologyBird gets a mail.
  If the AI check is down or `ANTHROPIC_API_KEY` is missing, messages go through (only the link/contact filter applies).
- The tables (`supabase/migrations/20261228130000_lounge_chat.sql`, `20261231120000_lounge_strikes.sql`) have RLS on and no policies; only the API routes
  under `/api/lounge` touch them, with `SUPABASE_SECRET_KEY`.
- The club name lives in one place: `CLUB` in `lib/i18n.ts`.

## The 11pm Club membership (Stripe)

- `/membership`: plans (monthly €9.99, yearly €89; no VAT, KOR small business scheme), a required
  "start now, I waive my 14-day withdrawal right" checkbox, then Stripe Checkout (`/api/checkout`, iDEAL/card,
  no Stripe Tax). Members see their plan and a "Manage membership" button (`/api/billing`, Stripe customer portal).
- `/api/stripe/webhook` is the only writer of `memberships`: it handles `checkout.session.completed` and
  `customer.subscription.created|updated|deleted`, stores status, plan, period end, Stripe ids and the waiver moment,
  Schema: `supabase/migrations/20261203120000_membership_checkout.sql`.
- Stripe setup: two recurring prices (monthly, yearly), Stripe Tax off, customer portal on (cancel at period end),
  webhook endpoint `https://app.astrologybird.com/api/stripe/webhook` with the four events above. Env vars in `.env.example`.
- The membership page and nav link stay closed until `STRIPE_SECRET_KEY` and the price ids are set.

## Legal and AI label

- `/terms` and `/privacy` (English binding text; `/nl/...` shows the same with a note). Company details come from
  `NEXT_PUBLIC_COMPANY_*`. Footer links to both.
- Ask the Bird shows an "AI" badge and a notice that the user is talking to an AI; the digest note says it is written by AI (EU AI Act art. 50).
