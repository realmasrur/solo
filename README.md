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

**Best historical setup.** On every Analyze / Planner page, one button backtests ±5%, ±8%, ±12%, ±15%, ±20%, ±30% and full range over 30 or 90 days and shows the single best range: net return vs HODL, days in range, in-range fee APR and IL drag, plus a ranking of every width and a one-line comparison against ±5%. A High / Medium / Low confidence badge (volume steadiness, volatility steadiness, sample size) sits next to every result.

**Dead-pool post-mortem.** For dead, dying and fee-trap pools, Solo opens a hypothetical position at the pool's best-looking moment (peak 7-day volume), uses the best range, and explains what happened, for example "this pool's optimal range still lost money because volume died after day 9".

**Ask Solo.** The Ask Solo button in the header, next to the wallet button, opens a chat panel with suggested questions where you can ask in plain English: "Which pools beat HODL last month?", "Safest high volume SOL pairs right now", "Which pools died after good early volume?", "Best range for SOL/USDC on Orca last 90 days", "Compare Raydium vs Orca SOL/USDC for a $10k position", plus most-volume pools, impermanent-loss rankings, a DEX leaderboard and "is this pool worth it?" verdicts. Each answer is a one-or-two-sentence verdict, the numbers behind it (table, cards or metrics), a chart when it helps, and action buttons (Open in Planner, Run "Would this have survived?", Compare these). The best-range question jumps straight into the Optimal Range result.

The Solo monogram is the assistant's avatar, the favicon, the mobile header logo and the loading mark. `components/BorderBeam.tsx` is a small animated border used on the Ask input, the thinking bubble and the Best historical setup button.

Other details: round profile menu with the connected wallet's icon and address, in-app help center, an optional guided tour (driver.js) that only runs when the user asks for it, and a layout that switches from tables to cards on small screens.

## How it works

### Data (CoinGecko onchain API)

All market data comes from CoinGecko's onchain endpoints, called from Next.js route handlers so the API key never reaches the browser.

| Endpoint | Used for |
| --- | --- |
| `GET /onchain/networks/solana/dexes/{dex}/pools` | The All pools view |
| `GET /onchain/networks/solana/tokens/{mint}/pools` | Pools for a token (pages 1 to 3, so thin and abandoned pools are included) |
| `GET /onchain/networks/solana/pools/{address}/ohlcv/day` | Daily price and volume history for backtests |
| `GET /onchain/networks/solana/tokens/multi/{addresses}` | Token logos, batched 30 per call |
| `GET /coins/solana/contract/{address}`, `GET /coins/markets` | Logo fallbacks (by contract, and by symbol for well-known tokens) |

### Token logos

`<TokenLogo>` and `<PairLogo>` (`components/TokenLogo.tsx`) render CoinGecko logos next to every pool. They call `/api/logos`, which resolves token mints on the server with the Pro key, caches hits for a day, and returns plain image URLs from CoinGecko's CDN, so the key never reaches the browser. Requests made in the same moment are batched into one call. If a logo is missing, rate-limited or no key is set, a coloured letter badge is shown instead.

### Backtest

For each pool, Solo opens a hypothetical position every three days at a range of ±w around the entry price, holds it for H days (7, 30 or 90), and records fees, impermanent loss and time in range. Results are averaged across all windows.

- **Position value** uses the standard concentrated-liquidity formulas. With price normalised to 1 at entry, range `[pa, pb]` and liquidity `L`:
  `V(p) = L(2√p − p/√pb − √pa)` inside the range, and all-token-A or all-token-B outside it.
- **Capital efficiency** versus a full-range position: `1 / (1 − (pa/pb)^¼)`.
- **Fees** accrue each day in proportion to the share of that day's high-low range that overlaps the position's range, at `capital × efficiency × (that day's volume × fee ÷ TVL)`, so fees follow the real volume curve, including a collapse.
- **Range grid**: for each width, every rolling window (step of 3 days, plus the latest) is simulated; the best width has the highest average net return. Full range uses constant-product math (`V = c·√r`, HODL = `c·(1+r)/2`). In-range fee APR = total fees ÷ total days in range × 365.
- **Confidence** = 0.5 × volume steadiness (1 − CV of 60-day volume) + 0.35 × volatility steadiness (30d vs 90d realised vol) + 0.15 × sample size (windows ÷ 20). High ≥ 0.65, Medium ≥ 0.4, otherwise Low; dead or dying pools are Low.
- **Collapse day**: the last day the 3-day average volume was still at least 15% of its peak within the post-mortem window.
- **Impermanent loss** is `V(end) − hold(end)`. **Net** is fees plus IL.
- **Dead pool**: no volume for more than 14 days, or TVL under $1,000. **Dying**: last-7-day volume below 10% of its peak. **Fee trap**: estimated APR above 50% with a negative average net result.

### Ask Solo engine

Questions are parsed by rules (intent, pair, DEX, horizon, capital, IL limit) and answered from the same backtests the rest of the app uses, over a sample of up to 26 pools (the 18 with the most volume plus the 8 thinnest). There is no language model in the loop, so every number is computed, and unsupported questions get example prompts instead of a guess. The 3 to 6 second wait before each answer is a deliberate thinking pause while pool history loads and backtests run. Risk score (0 to 100) blends confidence, volatility, worst-window loss and liquidity depth; dead pools score 100. "Last month" results replay each pool's best range over its most recent 30 days.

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
  cg.ts, mock.ts         CoinGecko client (pools, history, logos), demo data
  useLogo.ts             batched client logo loader
  tour.ts                driver.js tour
```

## Limitations

- The best range is chosen in hindsight and backtest windows overlap, so the effective sample is smaller than the window count. Treat it as a starting point.
- Fee APR uses current TVL for the whole history, because OHLCV data has no TVL history. Backtests assume constant liquidity.
- Candles are daily, so time in range within a day is approximated from the high-low overlap.
- Wallet positions are not decoded yet. Reading each position's range needs the Orca or Raydium SDK, so positions are tracked by entering the pool and range manually (stored in the browser).
- Ask Solo only sees the sampled pools, and dead pools often drop out of CoinGecko's lists, so "which pools died" is a floor, not a full census.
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
