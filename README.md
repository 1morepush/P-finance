# P-Finance

A personal income, debt payoff and savings tracker, installable from Safari or
Chrome as a home-screen app. Everything is kept on the device, in the browser's
`localStorage`. The one optional exception is bank linking, which goes through
a small worker you deploy yourself (see below).

## What it does

**Home**
- Log this week's income and get a suggested split: the bills due, living
  costs, savings, a cushion kept in checking, and extra toward the
  top-priority debt.
- Type a change in plain words ("paid 50 toward Omio", "got paid 335") and confirm it
  before anything moves. Parsed by rules on the phone, not sent anywhere.
- A year of Sunday-to-Saturday weeks that swipes sideways, with each week's
  debt payments and subscriptions counted on the day they come out.
- Runway, progress over time, insights, and a payoff projection for the
  credit card.

**Debts**
- Instalment plans, revolving credit and informal debts owed to people, with
  running tabs for the last.
- Grouped by lender, with unconfirmed debts shown but kept out of the totals,
  and a log of cleared debts and payments.
- A what-if card for extra payments.

**Calendar**
- Month grids that scroll, with every scheduled payment and dated
  subscription on its day. Pay or undo from any day.
- Export the schedule to a phone calendar (`.ics`).

**Income**
- Income sources and a log of income received.
- A FedEx (or any NC hourly W-2) paycheck estimator using 2026 federal, FICA
  and NC rates, and a plan for where the check goes. When it falls short, it
  shows how many DoorDash hours or Depop sales would close the gap.
- Living costs, with optional due dates.
- DoorDash shift log, including mileage (measured or estimated from the fuel
  range) and fuel cost.

**Settings**
- Payoff strategy: priority tiers, avalanche (highest APR first) or snowball
  (smallest balance first).
- Savings rate and checking cushion.
- JSON backup and restore.
- Optional bank-balance linking through Stripe.
- The app version and what each release changed.

## Data and figures

The app ships with a reconciled set of debts, income sources and living costs
in `src/data/seed.ts`. A new device starts from these. When they change,
bump `SEED_VERSION`: devices holding older figures are offered the update
rather than silently keeping their copy. Loading an update replaces only the
seeded collections. Payments logged on the device since `SEED_DATE` are
re-applied, and income sources and living costs added on the device are kept.

The seed is compiled into the public bundle, and this repository is public.
Anything in `seed.ts` can be read by anyone.

Take a backup from Settings regularly. `localStorage` is cleared when site
data is cleared, and on iOS it can be evicted from a browser tab that goes
unused. A home-screen install is safer than a tab.

## Versions

`src/version.ts` holds the release list, newest first. The app shows the
version in the header, and what changed after an update.

- **Major** (`6.0` → `7.0`): something can be done that could not be done
  before, such as a new tab, calculator or kind of record.
- **Minor** (`6.4` → `6.5`): everything else, including corrections to the
  figures, fixes and refinements.

Add new releases to the top. Never edit or renumber one that has shipped.

## Development

```bash
npm install
npm run dev      # local dev server
npm run lint     # oxlint
npm run build    # type-check and build to dist/
```

App icons are generated from `scripts/icon-source.svg` by
`node scripts/generate-icons.mjs`.

## Deploying to GitHub Pages

`.github/workflows/deploy.yml` builds and deploys `dist/` on every push to
`main`. To turn it on:

1. In the repo, go to **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Push to `main` (or run the workflow manually from the Actions tab).

Once it's deployed, open the Pages URL in Safari on your phone and use
**Share → Add to Home Screen** to install it like an app. When a new version
is ready the app offers a reload.

The Vite `base` path in `vite.config.ts` is set to `/P-finance/` to match this
repo's GitHub Pages URL. If you rename the repo, update that value to match.

## Bank linking (optional)

The app is static files, so it cannot hold a Stripe secret key. `worker/`
contains a single-file Cloudflare worker that holds the key, opens Stripe's
bank-linking screen, and reads back balances only. It stores nothing. Setup,
in test or live mode, is in [`worker/README.md`](worker/README.md).
