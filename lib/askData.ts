// Loads a sample of Solana pools with price history and precomputes everything the Ask engine needs.
import { Candle, Pool, PoolStats } from './types'
import { analyze } from './backtest'
import { optimize, latestRun, Width } from './optimizer'

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
export const pairKey = (p: Pool) => p.name.replace(/\s*\d+(\.\d+)?%$/, '').replace(/\s/g, '').toUpperCase()
export const dexLabel = (d: string) => d.split('-').map((x) => (/^(clmm|dlmm|amm)$/.test(x) ? x.toUpperCase() : x.charAt(0).toUpperCase() + x.slice(1))).join(' ')

export type Latest = { w: Width; net: number; fees: number; il: number; days: number; aprIn: number }
export type Opt = NonNullable<ReturnType<typeof optimize>>
export type Row = { pool: Pool; candles: Candle[]; stats: PoolStats; opt: { 30: Opt | null; 90: Opt | null }; latest: { 30: Latest | null; 90: Latest | null }; risk: number; pair: string }

/** 0 (safest) to 100 (riskiest): confidence, volatility, worst-window loss and liquidity depth. Dead pools = 100. */
export function riskScore(p: Pool, s: PoolStats, worst: number) {
  const conf = 1 - s.confidence.score, vol = Math.min(1, s.dailyVol / 0.08)
  const tail = Math.min(1, Math.abs(Math.min(0, worst)) / 0.15), depth = 1 - Math.min(1, Math.log10(Math.max(p.tvl, 1)) / 7)
  let r = 100 * (0.35 * conf + 0.25 * vol + 0.2 * tail + 0.2 * depth)
  if (s.status === 'dying') r += 25
  if (s.status === 'dead') r = 100
  return Math.min(100, Math.round(r))
}

function build(pool: Pool, candles: Candle[]): Row {
  const stats = analyze(pool, candles, 0.15, 30)
  const opt = { 30: optimize(candles, pool, 30), 90: optimize(candles, pool, 90) }
  const latest = { 30: opt[30] ? latestRun(candles, pool, opt[30]!.best.w, 30) : null, 90: opt[90] ? latestRun(candles, pool, opt[90]!.best.w, 90) : null }
  const worst = opt[30]?.results.find((r) => r.w === 0.15)?.worst ?? 0
  return { pool, candles, stats, opt, latest, risk: riskScore(pool, stats, worst), pair: pairKey(pool) }
}

let cache: Promise<Row[]> | null = null
export function loadUniverse(): Promise<Row[]> {
  if (!cache) {
    cache = (async () => {
      const j = await (await fetch('/api/allpools')).json()
      if (j.error) throw new Error(j.error)
      const pools: Pool[] = j.pools
      const byVol = [...pools].sort((a, b) => b.vol24 - a.vol24)
      // top pools by volume, plus the thinnest / lowest-turnover pools so collapsed ones can show up
      const rest = byVol.slice(18).filter((p) => p.tvl > 100).sort((a, b) => a.vol24 / Math.max(a.tvl, 1) - b.vol24 / Math.max(b.tvl, 1)).slice(0, 8)
      const pick = [...byVol.slice(0, 18), ...rest]
      const out: Row[] = []
      for (let i = 0; i < pick.length; i += 6) {
        const res = await Promise.all(pick.slice(i, i + 6).map(async (p) => {
          try { const r = await (await fetch(`/api/ohlcv?pool=${p.address}`)).json(); return r.candles?.length >= 14 ? build(p, r.candles) : null } catch { return null }
        }))
        res.forEach((x) => x && out.push(x))
      }
      if (!out.length) throw new Error('no pool history available')
      return out
    })().catch((e) => { cache = null; throw e })
  }
  return cache
}
