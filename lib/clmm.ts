// Concentrated-liquidity (Uniswap-v3 style, used by Orca/Raydium CLMM/Meteora DLMM approx.)
// All prices are normalised so the entry price = 1. Range = [1-w, 1+w].
export type Day = { l: number; h: number; c: number; apr?: number } // apr: that day's full-range fee APR (from the day's own volume)

export const boost = (w: number) => { const a = 1 - w, b = 1 + w; return 1 / (1 - Math.pow(a / b, 0.25)) } // capital efficiency vs full range
export const liq = (capital: number, pa: number, pb: number) => capital / (2 - 1 / Math.sqrt(pb) - Math.sqrt(pa))
export function value(L: number, p: number, pa: number, pb: number) {
  if (p <= pa) return L * (1 / Math.sqrt(pa) - 1 / Math.sqrt(pb)) * p
  if (p >= pb) return L * (Math.sqrt(pb) - Math.sqrt(pa))
  return L * (2 * Math.sqrt(p) - p / Math.sqrt(pb) - Math.sqrt(pa))
}
export function hold(L: number, p: number, pa: number, pb: number) {
  const x0 = L * (1 - 1 / Math.sqrt(pb)), y0 = L * (1 - Math.sqrt(pa))
  return x0 * p + y0
}
export function ilPct(w: number, end: number) {
  const pa = 1 - w, pb = 1 + w, L = liq(1, pa, pb)
  return value(L, end, pa, pb) / hold(L, end, pa, pb) - 1
}

/** Walk a price path day by day: fees only accrue while price is inside the range (fraction of the day's high-low). */
export function simulate(days: Day[], w: number, capital: number, feeAprFull: number) {
  const pa = 1 - w, pb = 1 + w, L = liq(capital, pa, pb), b = boost(w), daily = feeAprFull / 365
  let fees = 0, inDays = 0
  for (const d of days) {
    const frac = d.h === d.l ? (d.l >= pa && d.l <= pb ? 1 : 0) : Math.max(0, Math.min(d.h, pb) - Math.max(d.l, pa)) / (d.h - d.l)
    fees += capital * b * (d.apr != null ? d.apr / 365 : daily) * frac; inDays += frac
  }
  const end = days[days.length - 1].c
  const il = value(L, end, pa, pb) - hold(L, end, pa, pb)
  return { fees, il, net: fees + il, inDays, end, outAtEnd: end < pa || end > pb }
}

/** Full-range (constant-product) position: always in range, IL = V - HODL with V = c*sqrt(r), HODL = c*(1+r)/2. */
export function simulateFull(days: Day[], capital: number, feeAprFull: number) {
  let fees = 0
  for (const d of days) fees += capital * (d.apr != null ? d.apr : feeAprFull) / 365
  const end = days[days.length - 1].c
  const il = capital * (Math.sqrt(end) - (1 + end) / 2)
  return { fees, il, net: fees + il, inDays: days.length, end, outAtEnd: false }
}
