import { Candle, Pool, PoolStats } from './types'
import { Day, simulate, ilPct } from './clmm'

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
const std = (a: number[]) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))) }
const DAY = 86400

/** Window of candles -> normalised days (entry = 1) with each day's own full-range fee APR, so fees follow the real volume curve. */
export const toDays = (win: Candle[], p0: number, pool: Pool): Day[] =>
  win.map((c) => ({ l: c.l / p0, h: c.h / p0, c: c.c / p0, apr: Math.min(20, (c.v * pool.fee) / Math.max(pool.tvl, 1) * 365) }))

/** Rolling backtest: open a ±w position at the start of every 3rd day, hold H days, record fees / IL / time in range. */
export function analyze(pool: Pool, candles: Candle[], w = 0.15, H = 30): PoolStats {
  const now = Date.now() / 1000
  const lastT = candles.length ? candles[candles.length - 1].t : 0
  const daysSinceActive = candles.length ? (now - lastT) / DAY : 999
  const vol30 = candles.filter((c) => c.t >= now - 30 * DAY).reduce((s, c) => s + c.v, 0) / 30
  const feeApr = Math.min(20, (vol30 * pool.fee) / Math.max(pool.tvl, 1) * 365)

  const byDay = new Map<number, number>()
  candles.forEach((c) => byDay.set(Math.floor(c.t / DAY), c.v))
  const nowDay = Math.floor(now / DAY)
  const dv = Array.from({ length: 60 }, (_, i) => byDay.get(nowDay - i) ?? 0)
  const consistency = mean(dv) > 0 ? Math.max(0, 1 - std(dv) / mean(dv)) : 0

  const rets = candles.slice(-90).map((c, i, a) => (i ? Math.log(c.c / a[i - 1].c) : 0)).slice(1)
  const dailyVol = std(rets)

  const res = { days: [] as number[], out: [] as number[], fees: [] as number[], il: [] as number[], net: [] as number[], apr: [] as number[] }
  for (let s = 0; s + H <= candles.length; s += 3) {
    const win = candles.slice(s, s + H), p0 = candles[s].o
    const aprW = Math.min(20, (mean(win.map((c) => c.v)) * pool.fee) / Math.max(pool.tvl, 1) * 365)
    const r = simulate(toDays(win, p0, pool), w, 1, aprW)
    res.days.push(r.inDays); res.out.push(r.outAtEnd ? 1 : 0); res.fees.push(r.fees); res.il.push(r.il); res.net.push(r.net); res.apr.push(aprW)
  }
  const recent7 = mean(candles.filter((c) => c.t >= now - 7 * DAY).map((c) => c.v))
  const peak7 = Math.max(0, ...candles.map((_, i) => mean(candles.slice(Math.max(0, i - 6), i + 1).map((c) => c.v))))
  let status: PoolStats['status'] = 'active'
  if (daysSinceActive > 14 || pool.tvl < 1000) status = 'dead'
  else if (peak7 > 0 && recent7 < 0.1 * peak7) status = 'dying'

  const sig = dailyVol * Math.sqrt(H)
  // Confidence: how steady were volume and volatility, and how many windows back the numbers
  const rv30 = std(rets.slice(-30)), rv90 = std(rets)
  const volStab = rv90 > 0 ? 1 - Math.min(1, Math.abs(rv30 / rv90 - 1)) : 0.5
  const score = 0.5 * consistency + 0.35 * volStab + 0.15 * Math.min(1, res.net.length / 20)
  const level: 'High' | 'Medium' | 'Low' = status !== 'active' ? 'Low' : score >= 0.65 ? 'High' : score >= 0.4 ? 'Medium' : 'Low'
  const confidence = { level, score, volume: consistency, volatility: volStab, note: `Volume steadiness ${Math.round(consistency * 100)}%, volatility steadiness ${Math.round(volStab * 100)}%, ${res.net.length} backtest windows${status !== 'active' ? `, pool is ${status}` : ''}` }
  return {
    confidence, feeApr, peakApr: Math.max(feeApr, ...res.apr, 0), consistency, dailyVol,
    avgDaysInRange: mean(res.days), pctWindowsOut: mean(res.out), avgFees: mean(res.fees), avgIl: mean(res.il),
    avgNet: mean(res.net), worstNet: res.net.length ? Math.min(...res.net) : 0, status, daysSinceActive, windows: res.net.length,
    ilRegimes: [['Calm', 0.5], ['Normal', 1], ['Wild', 2]].map(([label, m]) => ({ label: label as string, il: ilPct(w, Math.max(0.05, 1 - (m as number) * sig)) })),
  }
}
