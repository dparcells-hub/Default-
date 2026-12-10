# Real Estate Portfolio

One place to track every property you own (rentals, commercial buildings, your home, a second home, land) and to check it automatically for anything that needs attention.

![Portfolio dashboard](docs/screenshots/portfolio-dashboard.png)

## What it does

### Portfolio dashboard
- Total equity, portfolio value, debt, loan-to-value, monthly rent and rental cash flow, plus the monthly carrying cost of homes you live in.
- Equity and debt for each property, side by side.
- A table of every property: value, debt, equity, LTV, rent, cash flow, cap rate and check status.

### Automatic checks
These run every time the app is opened. Each property is checked for:

| Area | What gets flagged |
|---|---|
| Insurance | No active policy (critical); renewals within 30/60 days; property coverage below 80% of value |
| Leases | Ended but still marked active (critical); expiring within 30/90 days; upcoming annual rent escalations |
| Occupancy | Vacant units at investment properties |
| Bills | Overdue unpaid bills (critical); bills due within 7 days |
| Financing | Loans maturing within 6 months (critical) or 12 months; past-maturity loans; adjustable-rate resets within 90 days; LTV over 80%; debt over value (critical); loan balances not confirmed in a year |
| Property tax | Due within 14/45 days, or the due date has passed |
| Valuation | No current value, or the last value is over a year old |
| Cash flow | Negative estimated monthly cash flow at investment properties |
| Missing data | Missing purchase details or tax information |

Every threshold lives in `THRESHOLDS` in `src/lib/checks.ts`.

### For each property
- **Value & Debt:** valuation history with a chart (appraisals, broker opinions, online estimates), loans with balances amortized forward to today, and carrying costs (property tax, next due date, HOA, ownership share and owning entity).
- **Leases, expenses, insurance, investors and cash-flow history,** carried over from the earlier version, including PDF upload and extraction.
- Vendors, investors, documents, operating agreements and reports pages are unchanged in function.

## Running it

Requires Node.js 18.17 or newer.

```bash
npm ci
npm run dev        # http://localhost:3000
```

For a production build: `npm run build && npm start`.

On an empty portfolio the dashboard offers **Load sample portfolio**: five made-up properties labeled "Sample:" that show every kind of check. **Remove sample data** on the dashboard deletes them and leaves your own records alone.

The layout adapts to phones: the sidebar becomes a menu button, and a red dot on it means critical checks are open.

## Your data

Everything is stored locally in a SQLite file at `data/property-mgmt.db`; nothing is sent anywhere. Back up that file to back up your portfolio. New tables and columns are added automatically to an existing database on startup.

## Branding

The app uses JLL brand colors (red `#E30613`, black and neutral grays). To show the official JLL logo, save the file as `public/brand/jll-logo.svg` (or `.png`). It appears automatically in the sidebar and phone header. Until then a plain "JLL" text label stands in.

## Tests

```bash
npm test
```

Unit tests cover the checks engine: every rule, the severity windows, loan amortization, cash-flow math and sort order.
