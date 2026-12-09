import { Day, simulate } from './clmm'

export type Scenario = { name: string; end: number; shape: 'linear' | 'chop' | 'gap' }
export const SCENARIOS: Scenario[] = [
  { name: 'Sideways chop', end: 0, shape: 'chop' },
  { name: 'Grind up +25%', end: 0.25, shape: 'linear' },
  { name: 'Grind down -25%', end: -0.25, shape: 'linear' },
  { name: 'Pump +100%', end: 1, shape: 'linear' },
  { name: 'Crash -60%', end: -0.6, shape: 'gap' },
]

export function makePath(s: Scenario, H: number, band: number, amp: number): Day[] {
  return Array.from({ length: H }, (_, i) => {
    const t = (i + 1) / H
    let c = 1 + s.end * t
    if (s.shape === 'chop') c = 1 + amp * Math.sin((2 * Math.PI * (i + 1)) / 9)
    if (s.shape === 'gap') c = i < 3 ? 1 - 0.1 * (i + 1) : 1 + s.end
    return { c, l: c * (1 - band), h: c * (1 + band) }
  })
}

export function runScenarios(w: number, capital: number, apr: number, H: number, dailyVol: number) {
  const amp = Math.max(0.03, dailyVol * Math.sqrt(H) * 0.5)
  return SCENARIOS.map((s) => ({ s, r: simulate(makePath(s, H, dailyVol * 0.5, amp), w, capital, apr) }))
}

/** Net PnL (% of capital) across end-prices for the P&L curve. */
export function curve(w: number, apr: number, H: number, dailyVol: number) {
  const pts: { x: number; y: number }[] = []
  for (let m = -70; m <= 100; m += 5) {
    const s: Scenario = { name: '', end: m / 100, shape: 'linear' }
    pts.push({ x: m, y: simulate(makePath(s, H, dailyVol * 0.5, 0), w, 1, apr).net * 100 })
  }
  return pts
}
