import { Candle, Pool } from './types'
import { Day, simulate, simulateFull } from './clmm'
import { toDays } from './backtest'

export type Width = number | 'full'
export const GRID: Width[] = [0.05, 0.08, 0.12, 0.15, 0.2, 0.3, 'full']
export const wLabel = (w: Width) => (w === 'full' ? 'Full range' : `±${Math.round(w * 100)}%`)
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
const fp = (n: number, d = 1) => `${(n * 100).toFixed(d)}%`
const run = (days: Day[], w: Width) => (w === 'full' ? simulateFull(days, 1, 0) : simulate(days, w, 1, 0))

export type WidthResult = { w: Width; net: number; fees: number; il: number; days: number; aprInRange: number; winRate: number; worst: number; windows: number }

/** Rolling backtest of one range width. Net = fees + IL vs holding, as a fraction of capital, averaged over every H-day window. */
export function backtestWidth(candles: Candle[], pool: Pool, w: Width, H: number): WidthResult | null {
  const n = candles.length, starts: number[] = []
  for (let s = 0; s + H <= n; s += 3) starts.push(s)
  if (n >= H && starts[starts.length - 1] !== n - H) starts.push(n - H) // always include the most recent window
  if (!starts.length) return null
  const nets: number[] = [], fees: number[] = [], ils: number[] = [], inDays: number[] = []
  for (const s of starts) {
    const win = candles.slice(s, s + H)
    const r = run(toDays(win, win[0].o, pool), w)
    nets.push(r.net); fees.push(r.fees); ils.push(r.il); inDays.push(r.inDays)
  }
  const sumFees = fees.reduce((a, b) => a + b, 0), sumDays = inDays.reduce((a, b) => a + b, 0)
  return {
    w, net: mean(nets), fees: mean(fees), il: mean(ils), days: mean(inDays), aprInRange: sumDays > 0 ? sumFees / (sumDays / 365) : 0,
    winRate: nets.filter((x) => x > 0).length / nets.length, worst: Math.min(...nets), windows: nets.length,
  }
}

/** Best historical setup: try every width in GRID, keep the one with the highest average net return vs HODL. */
export function optimize(candles: Candle[], pool: Pool, H: number) {
  const results = GRID.map((w) => backtestWidth(candles, pool, w, H)).filter(Boolean) as WidthResult[]
  if (!results.length) return null
  const best = results.reduce((a, b) => (b.net > a.net ? b : a))
  return { results, best, windows: best.windows }
}

/** Dead-pool post-mortem: open at the pool's best-looking moment (peak 7-day volume), use the best range, and see what happened. */
export function postMortem(pool: Pool, candles: Candle[], Hin: number) {
  const n = candles.length, H = Math.min(Hin, n)
  if (H < 10) return null
  const ma7 = candles.map((_, i) => mean(candles.slice(Math.max(0, i - 6), i + 1).map((c) => c.v)))
  let peakIdx = 0; ma7.forEach((v, i) => { if (i >= 2 && v > ma7[peakIdx]) peakIdx = i })
  const s = Math.max(0, Math.min(peakIdx - 6, n - H))
  const win = candles.slice(s, s + H), days = toDays(win, win[0].o, pool)
  const rs = GRID.map((w) => ({ w, r: run(days, w) }))
  const best = rs.reduce((a, b) => (b.r.net > a.r.net ? b : a))

  const vols = win.map((c) => c.v), ma3 = vols.map((_, i) => mean(vols.slice(Math.max(0, i - 2), i + 1))), pk = Math.max(...ma3)
  let collapseDay: number | null = null, kind: 'faded' | 'stopped' | null = null
  if (pk > 0) {
    let k = 0; ma3.forEach((v, i) => { if (v >= 0.15 * pk) k = i })
    const stale = (Date.now() / 1000 - candles[n - 1].t) / 86400
    if (k < H - 1) { collapseDay = k + 1; kind = 'faded' } else if (s + H === n && stale > 3) { collapseDay = H; kind = 'stopped' }
  }
  let share: number | null = null
  if (collapseDay) { const all = run(days, best.w).fees, before = run(days.slice(0, collapseDay), best.w).fees; share = all > 0 ? before / all : null }

  const lbl = wLabel(best.w), net = best.r.net
  const why = collapseDay ? (kind === 'stopped' ? `trading stopped after day ${collapseDay}` : `volume died after day ${collapseDay}`)
    : best.r.inDays < H * 0.5 ? 'price left the range for most of the period' : 'fees did not cover impermanent loss'
  const message = net < 0
    ? `This pool's optimal range (${lbl}) still lost ${fp(-net)} over ${H} days from its peak because ${why}.`
    : collapseDay
      ? `This pool's optimal range (${lbl}) made ${fp(net)} over ${H} days from its peak, but ${share != null ? fp(share, 0) : 'most'} of the fees came before ${kind === 'stopped' ? 'trading stopped' : 'volume died'} on day ${collapseDay}.`
      : `This pool's optimal range (${lbl}) returned ${fp(net)} over ${H} days from its peak, and volume held up.`
  return { message, H, volumes: vols, best: { w: best.w, label: lbl, net, days: best.r.inDays, fees: best.r.fees, il: best.r.il }, collapseDay, kind, feeShareBefore: share }
}

/** What a given width would have done over the most recent H days (used for "last month" questions). */
export function latestRun(candles: Candle[], pool: Pool, w: Width, H: number) {
  if (candles.length < H) return null
  const win = candles.slice(-H), r = run(toDays(win, win[0].o, pool), w)
  return { w, net: r.net, fees: r.fees, il: r.il, days: r.inDays, aprIn: r.inDays > 0 ? r.fees / (r.inDays / 365) : 0 }
}
