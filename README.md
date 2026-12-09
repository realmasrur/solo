<p align="center"><img src="public/solo-logo.png" alt="Solo" height="44" /></p>

<p align="center"><b>Solana LP risk and fee optimizer, built to show the pools that died, not just the ones that survived.</b></p>

---

## The problem

Liquidity providers on Solana pick concentrated-liquidity pools by looking at a headline fee APR. That number hides three things:

1. **Survivorship bias.** Dashboards rank the pools that are still alive. The pools that looked just as good last quarter and then lost their volume are gone from the list.
2. **Range risk.** A tight range multiplies fees only while price stays inside it. Once price leaves, the position earns nothing while still carrying impermanent loss.
3. **Fees vs. IL.** A high APR means little if impermanent loss eats it.

Solo answers three questions for a given amount of capital:

- Which pools for this pair are actually worth providing liquidity to right now?
- How much fee income versus impermanent loss should I realistically expect?
- What happens if the range I choose gets left behind?

## Features

| View | What it does |
| --- | --- |
| **All pools** | Every Raydium, Orca and Meteora pool from CoinGecko. Search, filter by DEX or minimum TVL, sort by TVL, volume, estimated APR, 24h change or age. Shows fee tier, price, volume, TVL, turnover, estimated APR, transactions and age. Any pool can be sent to the backtest with one tap. |
| **Pair pools** | Side-by-side comparison of the pools for one token pair: 30-day fee APR, volume consistency, average days in range, IL at a normal move and average net result per window. |
| **Planner** | Inputs: capital, price range (or an auto-suggested range from volatility) and horizon. Outputs: fees, IL and net result under five price paths, including paths that leave the range, plus a net P&L curve across end prices. Assumptions are shown next to the results. |
| **Dead pools** | Flags dead, dying and fee-trap pools, and compares the average net result of survivors only against all pools, which quantifies the survivorship bias. |
| **Risk** | Connect a wallet to read balances, track a position by pool and price range, and get alerts such as "price is outside your range" or "pool volume is down 60%, fee income is collapsing". |

Other details: round profile menu with the connected wallet's icon and address, in-app help center, an optional guided tour (driver.js) that only runs when the user asks for it, and a layout that switches from tables to cards on small screens.

## How it works

### Data (CoinGecko onchain API)

All market data comes from CoinGecko's onchain endpoints, called from Next.js route handlers so the API key never reaches the browser.

| Endpoint | Used for |
| --- | --- |
| `GET /onchain/networks/solana/dexes/{dex}/pools` | The All pools view |
| `GET /onchain/networks/solana/tokens/{mint}/pools` | Pools for a token (pages 1 to 3, so thin and abandoned pools are included) |
| `GET /onchain/networks/solana/pools/{address}/ohlcv/day` | Daily price and volume history for backtests |

### Backtest

For each pool, Solo opens a hypothetical position every three days at a range of ±w around the entry price, holds it for H days (7, 30 or 90), and records fees, impermanent loss and time in range. Results are averaged across all windows.

- **Position value** uses the standard concentrated-liquidity formulas. With price normalised to 1 at entry, range `[pa, pb]` and liquidity `L`:
  `V(p) = L(2√p − p/√pb − √pa)` inside the range, and all-token-A or all-token-B outside it.
- **Capital efficiency** versus a full-range position: `1 / (1 − (pa/pb)^¼)`.
- **Fees** accrue each day in proportion to the share of that day's high-low range that overlaps the position's range, at `capital × efficiency × (volume × fee ÷ TVL)`.
- **Impermanent loss** is `V(end) − hold(end)`. **Net** is fees plus IL.
- **Dead pool**: no volume for more than 14 days, or TVL under $1,000. **Dying**: last-7-day volume below 10% of its peak. **Fee trap**: estimated APR above 50% with a negative average net result.

### Solana

`@solana/web3.js` with `@solana/wallet-adapter` (Phantom and Solflare). Solo reads the SOL balance and token accounts, and counts NFTs that may be CLMM position receipts. It never builds or requests a transaction signature.

## Getting started

Requirements: Node.js 18.17 or newer and a CoinGecko API key (the Analyst plan or any plan with onchain access).

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

### Environment variables

| Variable | Description |
| --- | --- |
| `COINGECKO_API_KEY` | Your CoinGecko API key. Server-side only. |
| `COINGECKO_PLAN` | `pro` (default) for paid plans, `demo` for a free demo key. |
| `NEXT_PUBLIC_SOLANA_RPC` | Optional. Your own RPC endpoint for wallet reads. Defaults to the public mainnet endpoint. |

Without `COINGECKO_API_KEY` the app runs on deterministic demo data and shows a banner saying so.

### Deploy

Import the repository into Vercel, add the variables above, and deploy. No other configuration is needed.

## Project structure

```
app/
  page.tsx               tabs, state, data loading
  api/allpools           CoinGecko proxy: pools across DEXes
  api/pools              CoinGecko proxy: pools for a token pair
  api/ohlcv              CoinGecko proxy: daily pool history
components/
  AllPools, PoolTable, Planner, DeadPools, Risk   the five views
  ProfileMenu, SettingsModal, HelpModal, Footer, Dropdown, ui
lib/
  clmm.ts                concentrated-liquidity math
  backtest.ts            rolling backtest and pool classification
  scenarios.ts           price-path simulator and P&L curve
  cg.ts, mock.ts         CoinGecko client, demo data
  tour.ts                driver.js tour
```

## Limitations

- Fee APR uses current TVL for the whole history, because OHLCV data has no TVL history. Backtests assume constant liquidity.
- Candles are daily, so time in range within a day is approximated from the high-low overlap.
- Wallet positions are not decoded yet. Reading each position's range needs the Orca or Raydium SDK, so positions are tracked by entering the pool and range manually (stored in the browser).
- Meteora DLMM bins are modelled with the same range math as v3-style pools.
- CoinGecko DEX ids can differ by plan. If a DEX returns no pools, check `GET /onchain/networks/solana/dexes` and update `DEX_IDS` in `lib/cg.ts`.
- On mobile, open Solo inside the Phantom or Solflare in-app browser to connect a wallet.

## Roadmap

- Decode live Orca Whirlpool and Raydium CLMM positions from the wallet.
- One-click deposit through Solana Actions and Blinks.
- Historical TVL for more accurate fee APR.
- Meteora bin-level modelling.

## Disclaimer

Solo produces estimates from historical data. It is not financial advice, and providing liquidity can lose money.
