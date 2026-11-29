![OrderBlock Banner](docs/assets/banner.jpg)

# OrderBlock — Live Order Blocks & Liquidity for Indian F&O

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?logo=prisma&logoColor=white)
![Market](https://img.shields.io/badge/NSE_F%26O-220_Symbols-2ea44f)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

A self-contained Next.js 16 terminal that surfaces Smart Money Concepts (SMC)
intelligence for the 220-symbol NSE F&O universe: order blocks, fair value
gaps, liquidity pools, volume profiles, classic pivot levels, session VWAP and
OI build-up classification — in a dark terminal aesthetic.

## Trading Terminal

![OrderBlock Trading Terminal](docs/assets/ui_screenshot.png)

## System Flow

```mermaid
flowchart LR
    A[Yahoo Finance / Sim Fallback] --> B[Server-Side Market Engine Singleton]
    B --> C[SMC Engine: Order Blocks, FVG, Liquidity, VWAP, Pivots]
    C --> D[OI Build-Up & Screener API]
    D --> E[5-Tab Trading Terminal + Canvas Chart Engine]
```

## Features

- **Trading Terminal** with 5 tabs — Flow Map, Liquidity Board, OI Build-Up,
  Order Block Charts, Market X-Ray — covering all 220 NSE F&O symbols.
- **OI Build-Up cards** — LONG BUILD-UP / SHORT BUILD-UP / SHORT COVERING /
  LONG UNWINDING classification (price x OI-change quadrants) with intensity
  scores and side filters.
- **Classic floor-trader pivots** — P / R1-R3 / S1-S3 from the previous
  session's H/L/C, rendered as a colour-coded table, chart lines and card
  stats (R:R to first pivots, nearest support/resistance).
- **Session VWAP** — badge on every symbol panel, chart overlay and a chart
  layer toggle.
- **7 chart timeframes** — 5m / 10m / 15m / 30m / 1h / 5h / 1D. 10m and 5h are
  aggregated in-session from 5m and 60m base bars; pivots and VWAP stay
  session-anchored and identical across timeframes.
- **Canvas chart engine** — candles, order blocks, FVG fill %, liquidity
  sweeps, volume profile, EMA 9/21, pivot lines, VWAP, crosshair, wheel zoom
  and drag pan.
- **Paywall demo** — ₹22/day unlock modal (local-only, no real payments).
- **Original content** — pricing page, 4 learn articles, disclaimer.

## Data modes

1. **Live** — quotes and candles are fetched from Yahoo Finance
   (`query1.finance.yahoo.com`) by a server-side engine singleton: a full
   universe sweep at boot, spark polling for the top board, staggered refresh
   of 20 symbols per minute, and on-demand candles per chart request.
2. **Deterministic simulation fallback** — if Yahoo is unreachable or a symbol
   404s, a seeded PRNG generates candles/quotes so every screen stays
   functional. No `Math.random()` anywhere: the same symbol + minute always
   produces the same series, so analysis results are stable.

Nothing is hardcoded: all prices, OI estimates, pivots, VWAP and analysis are
computed at runtime. The only static table is the NSE F&O contract list
(symbol, name, lot size) in `src/lib/market/universe.ts`.

> Note: Yahoo does not expose NSE futures open interest. The OI change shown is
> an estimate derived from session volume dynamics (labelled "OI Δ (EST)" in
> the UI). Run this on an Indian-market evening and the header shows
> MARKET CLOSED with the last session's data — that is expected.

## Run locally

Requirements: **Node.js 18.18+ (Node 20 LTS recommended)** and npm. No
database, API keys or external services are needed.

```bash
# 1. install dependencies
npm install

# 2a. development server  → http://localhost:3000
npm run dev

# 2b. or production mode
npm run build
npm start            # serves the standalone build on http://localhost:3000
```

- Port is fixed to **3000** for `npm run dev`; `npm start` honours
  `PORT=xxxx node .next/standalone/server.js` if you need another port.
- First load takes a few seconds while the engine sweeps the universe; the
  header badge flips from WARMING to LIVE.
- If your machine has no internet access the app still works — every symbol
  falls back to deterministic simulated data and the badge shows SIM.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Dev server on port 3000 (hot reload) |
| `npm run build` | Production build + copies static assets into the standalone output |
| `npm start` | Runs the standalone production server |
| `npm run lint` | ESLint (strict, zero warnings expected) |

## Project structure

```
src/
  app/
    page.tsx                    # SPA shell (hash router)
    api/market/                 # overview / symbol / movers / status routes
  components/ob/                # Landing, Dashboard, ChartPanel, ChartCanvas,
                                # SymbolModal (paywall cards), FlowMap, XRay...
  lib/market/
    universe.ts                 # 220-symbol NSE F&O reference table
    yahoo.ts                    # Yahoo Finance fetcher (retry/backoff)
    sim.ts                      # deterministic seeded simulation
    engine.ts                   # MarketEngine singleton (sweep/refresh/analysis)
    timeframes.ts               # 7-timeframe registry + OHLCV aggregation
    types.ts
  lib/smc/index.ts              # swings, order blocks, FVG, liquidity,
                                # volume profile, bias, pivots, VWAP
```

## API quick reference

```
GET /api/market/status                      → engine mode, live ratio, IST clock
GET /api/market/overview                    → 220 ranked rows (bias, buildUp, pivots, vwap)
GET /api/market/symbol?symbol=RELIANCE&tf=5h → candles + full analysis for one timeframe
GET /api/market/movers                      → top gainers/losers by bias score
```

## Disclaimer

Educational replica for demonstration only. Not investment advice; no real
payments; OI figures are volume-derived estimates, not exchange data.
