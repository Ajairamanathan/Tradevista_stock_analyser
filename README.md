# NEXUS STOCKS

A responsive, dark market-analysis terminal built with Next.js 14, React 18 and TypeScript. NEXUS is an engineering/demo screener backed by **synthetic financial data**. It is not connected to an exchange or brokerage and is not suitable for investment decisions.

Deploument link : https://tradevista-ajair.netlify.app/

## Features

- 6,000 generated equity records with synthetic fundamentals and 90 daily OHLCV bars per record.
- Multi-condition screener with AND/OR logic, numeric and text operators, a debounced global search, and browser-persisted presets.
- TanStack Table sorting, row selection and column visibility with TanStack Virtual windowed rendering.
- Interactive Lightweight Charts candlesticks with daily, weekly-aggregated and monthly-aggregated bars; SMA, EMA, Bollinger Bands, cumulative VWAP, RSI and MACD. RSI and MACD are separate panels.
- Local simulated price feed with configurable frequency and a rotating subscription; an optional WebSocket endpoint can be configured.
- Multiple browser-persisted watchlists, sector heatmap, market overview, company details and responsive navigation.
- Indian/global market selection, exchanges, index universes, country scoping and native-currency quote display.
- Optional Supabase email/password and Google authentication, email verification, password recovery, account-scoped preferences and PostgreSQL Row Level Security.
- Optional server-side market-data HTTP provider integration; synthetic values remain identified as synthetic.
- Unit tests and a repeatable 6,000-record multi-filter benchmark.

## Requirements and installation

- Node.js 18.17+ (Node.js 20 LTS recommended).
- npm 9+.

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`. To create a production build:

```powershell
npm run typecheck
npm test
npm run build
```

Lint with `npm run lint`. Run the focused filter benchmark using `npm run benchmark`.

## Architecture

| Area | Responsibility |
| --- | --- |
| `src/app` | Next.js App Router entry, document metadata and global CSS |
| `src/components` | Terminal shell, screener controls, virtualized table and charting UI |
| `src/hooks` | Lifecycle-managed local/configured market feed |
| `server.mjs` | Next.js custom server and local synthetic WebSocket endpoint |
| `src/store/market-store.ts` | Zustand market/filter/selection/chart/feed state and persisted user watchlist/preset state |
| `src/lib/stock-generator.ts` | Seeded generator for the 6,000-record synthetic dataset |
| `src/lib/filter-engine.ts` | Pure filtering and global search routines |
| `src/lib/market-socket.ts` | Validates configured WebSocket quote messages |
| `src/lib/indicators.ts` | Pure indicator calculation functions |
| `src/types` | Shared market, filter and stock contracts |

Market records are generated once when the market store is initialized. The stock table filters a deferred search value and uses a virtual window so only visible rows plus overscan are mounted. Filter conditions and sorting are evaluated client-side.

## Data simulation

The default dataset is deterministic for the supplied seed. Common ticker labels are included to make the interface recognizable, but generated price, fundamentals, OHLCV and all market movements are fictional. The UI labels the feed and generated data explicitly. No production provider is bundled.

By default the browser opens a WebSocket to the app's same-origin `/market` endpoint. The custom Node server subscribes it to up to 48 synthetic symbols, seeds its simulated prices from the generated browser records, and emits small random price changes at the selected interval (default 1.6 seconds). The UI identifies this as a **simulated WebSocket**, not an exchange connection. `npm run dev` and `npm start` both launch this custom server.

An optional external WebSocket may be set using `NEXT_PUBLIC_MARKET_WS_URL` in `.env.local` (see `.env.example`). The client sends `{ type: "subscribe", symbols: string[], referencePrices: Record<string, number>, frequencyMs: number }`. Incoming messages must be a JSON array with objects shaped like `{ "symbol": "AAPL", "price": 123.45 }`. The client validates symbols/prices, retries a closed connection with capped exponential backoff and closes the socket on unmount. The bundled `/market` endpoint validates same-origin upgrades and caps subscriptions; an external endpoint should only be configured when its source, authorization and data rights are understood. Connecting one does not make the bundled synthetic history authentic.

## Authentication and private customer data

Authentication is provided by Supabase Auth; credentials are never stored by NEXUS. To enable it:

1. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from your Supabase project. Do not put a service-role key in the browser or commit credentials.
2. Apply `supabase/migrations/202612040001_customer_data.sql` to the project. It creates the profile and customer-data tables, a new-user profile trigger and owner-only RLS policies.
3. In Supabase Auth, configure the site URL and allow redirect URLs for `/auth/callback` on your local and deployed origins. Enable email confirmation and configure SMTP for production.
4. For Google sign-in, configure the Google OAuth provider in Supabase and use the Supabase callback URL shown by the provider setup. Add the NEXUS `/auth/callback` URL to the Supabase allowed redirects.
5. Restart the Next.js server after setting environment variables. Visit `/signup`, `/login`, `/forgot-password` or `/reset-password`.

The middleware protects the dashboard and customer-data API when Supabase is configured; without credentials the existing local dashboard remains available, and authentication forms explain the required setup. The customer-data API derives the owner from the verified Supabase session and never accepts a client-supplied user ID. RLS independently enforces the same ownership boundary. Account preferences are automatically restored and saved after login. Browser data is separately scoped by the authenticated user ID; logout switches back to the anonymous local scope.

## Markets and authorized providers

The market selector scopes the existing screener and views to India/global, exchanges (NSE, BSE, NYSE, NASDAQ, LSE, TSE, XETRA), country, and supported index universes. Familiar Indian/global examples are included in the synthetic dataset. Displayed prices use the listing's native currency (INR, USD, GBP, JPY, or EUR). The preferred-currency setting is saved to the customer profile but does not perform FX conversion; aggregate market caps across currencies are explicitly unconverted.

Without a provider, the displayed market records and quotes are synthetic. To configure an authorized HTTP provider, set `MARKET_DATA_API_URL` and optionally `MARKET_DATA_API_KEY` in server environment variables. The server calls this endpoint with `universe`, `market`, `exchange`, and `country` query parameters and sends the key as a Bearer token. The provider must respond with `{"stocks":[...]}` where every stock is a complete record matching `Stock` in `src/types/stock.ts` (including native currency, market/exchange/country, indices, fundamentals, candles and volume). Polling is every 30 seconds; provider records are labeled separately from synthetic records. Do not configure this integration without provider authorization, data rights, and an understanding of the provider's timestamps and source. An optional provider WebSocket may be configured separately; use only a provider endpoint and message format you are authorized to access. API credentials are server-only. Configure nothing and no provider is contacted.

## Indicators

- **SMA(n)**: arithmetic mean of the last `n` close values.
- **EMA(n)**: seeded with the first `n`-bar arithmetic mean, then updated with `alpha = 2 / (n + 1)`.
- **Bollinger Bands(20, 2)**: 20-bar simple moving average plus/minus two population standard deviations.
- **VWAP**: cumulative typical-price (`(high + low + close) / 3`) weighted by volume, anchored at the first displayed historical bar.
- **RSI(14)**: Wilder-smoothed average gains and losses; values are bounded from 0 to 100.
- **MACD(12, 26, 9)**: fast EMA minus slow EMA, a 9-period EMA signal line, and their difference as histogram.

The generator currently produces 90 daily bars per record. Weekly/monthly chart intervals aggregate those daily OHLCV bars; all are synthetic and are not calibrated to a real trading session. The range selector cannot display more history than is generated.

## Performance benchmark

Run `npm run benchmark` to execute 30 repeated evaluations of four simultaneous conditions against all 6,000 generated records. The test warms up once, records `performance.now()` durations and reports median, p95 and matching record count. The test enforces the 200 ms median target. This is a filter-engine measurement, not end-to-end UI latency.

**Measured result (2026-12-04):** 6,000 records, four conditions, 30 measured runs after one warm-up; 188 matches. The isolated Node filter benchmark measured a **2.452 ms median** and **6.234 ms p95**. This passes the 200 ms engine target for this scenario.

Environment: Windows 11; Intel Core i7-13620H (10 cores / 16 logical processors); 15.6 GiB installed RAM; Node v24.18.0; npm 11.16.0. A separate production-browser inspection used the integrated Chromium 150.0.7871.250 at 1440 × 900: the screener mounted 25 table rows for 6,000 records, the page reported 80 MiB used / 95 MiB allocated JavaScript heap, and the document width stayed within the viewport. The heap API is Chromium-specific and approximate. This is one observation, not a memory ceiling or cross-browser guarantee.

The final Next production build reported `/` at 96.1 kB route size and 183 kB first-load JavaScript. These figures are build output, not a runtime latency benchmark.

Record the environment along with benchmark output:

```powershell
node --version
npm run benchmark
```

Filter timing is a Node microbenchmark and excludes React rendering. Browser row-count and heap observations above are a single manual production-page sample; smooth-scroll frame rate and long-session memory growth have not been benchmarked.

## Tests

`npm test` covers deterministic generation and input validation, filter operators and AND/OR semantics, indicator alignment and boundaries, native-currency market-cap formatting, market-universe and country scoping, safe same-origin auth redirects, configured socket quote validation, provider-vs-synthetic tick handling, store price and chart settings updates, simulated feed lifecycle/cleanup, debounced search and screener filter interaction. The benchmark is kept separately so it can also run on demand.

## Known limitations

- Synthetic data remains the default; external Supabase and market-provider behavior requires the operator configuration above. No market data provider, market-data license, or OAuth credentials are bundled.
- The default simulated WebSocket publishes to a subset of 48 records. External HTTP/WebSocket values depend on provider contracts and are not independently verified by NEXUS.
- Historical series currently contain 90 daily candles; the UI's longest view is constrained by this generated history.
- Without Supabase configuration, watchlists and presets persist only in this browser. With configuration, account data is synchronized to the user's private Supabase rows.
- Portfolio is a clearly identified informational workspace; transaction and valuation accounting is not implemented.
- This project does not provide financial advice.
- `npm audit --omit=dev` reports one critical and one high-severity production dependency advisory for the required Next.js 14.2.35 stack. npm only offered an automatic fix by upgrading to Next.js 16.5.0, which violates this project's explicit Next.js 14 constraint; that breaking upgrade was not applied. Treat the current build as a local/demo app, not an internet-exposed production deployment, until a compatible security fix or an approved framework upgrade is available.
