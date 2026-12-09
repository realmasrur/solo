// Deterministic demo data, used only when COINGECKO_API_KEY is not set, so the UI is explorable.
import { Candle, Pool } from './types'
const rng = (s: number) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)

export function mockPools(quote: string): Pool[] {
  const mk = (i: number, kind: string, dex: string, fee: number, tvl: number, vol24: number, name: string): Pool => ({
    address: `mock-${kind}-${i}`, name: `${name} ${(fee * 100).toFixed(2)}%`, dex, fee, tvl, vol24, price: 150, created: null,
  })
  return [
    mk(1, 'alive', 'orca', 0.0004, 4.2e6, 38e6, `SOL / ${quote}`),
    mk(2, 'alive', 'raydium', 0.0025, 1.9e6, 9e6, `SOL / ${quote}`),
    mk(3, 'alive', 'meteora', 0.0020, 2.6e6, 14e6, `SOL / ${quote}`),
    mk(4, 'trap', 'raydium', 0.01, 3.1e5, 1.1e6, `SOL / ${quote}`),
    mk(5, 'dying', 'orca', 0.003, 8e4, 4e4, `SOL / ${quote}`),
    mk(6, 'dead', 'raydium', 0.0025, 400, 0, `SOL / ${quote}`),
  ]
}

export function mockCandles(address: string, days = 120): Candle[] {
  const kind = address.split('-')[1], seed = +address.split('-')[2] * 7919, r = rng(seed)
  const volBase = { alive: 1.2e7, trap: 1.4e6, dying: 6e6, dead: 5e6 }[kind] ?? 1e6
  const vol = kind === 'trap' ? 0.06 : 0.035
  const end = Math.floor(Date.now() / 86400000) * 86; // placeholder to keep types simple
  const now = Math.floor(Date.now() / 1000), out: Candle[] = []
  let p = 150
  const cut = kind === 'dead' ? days - 40 : kind === 'dying' ? days : days
  for (let i = 0; i < cut; i++) {
    const o = p, c = o * Math.exp((r() - 0.5) * 2 * vol), h = Math.max(o, c) * (1 + r() * 0.015), l = Math.min(o, c) * (1 - r() * 0.015)
    let v = volBase * (0.5 + r())
    if (kind === 'dying') v *= Math.max(0.01, 1 - i / (days * 0.8)) ** 3
    if (kind === 'trap') v *= i < 30 ? 6 : 0.6
    out.push({ t: now - (days - i) * 86400, o, h, l, c, v }); p = c
  }
  void end
  return out
}

export function mockAllPools(): Pool[] {
  const pairs = ['SOL / USDC', 'JUP / SOL', 'BONK / SOL', 'WIF / USDC', 'JitoSOL / SOL', 'SOL / USDT', 'mSOL / SOL', 'PYTH / USDC', 'RAY / SOL', 'ORCA / USDC', 'JTO / SOL', 'POPCAT / SOL']
  const dexes = ['orca', 'raydium-clmm', 'meteora-dlmm', 'raydium']
  const fees = [0.0001, 0.0004, 0.0025, 0.003, 0.01]
  const r = rng(42)
  return Array.from({ length: 36 }, (_, i) => {
    const kind = i % 9 === 8 ? 'dead' : i % 7 === 6 ? 'dying' : i % 5 === 4 ? 'trap' : 'alive'
    const tvl = kind === 'dead' ? 200 + r() * 600 : kind === 'dying' ? 2e4 + r() * 8e4 : 1e5 * Math.pow(10, r() * 2.2)
    const vol24 = kind === 'dead' ? 0 : tvl * (0.2 + r() * 6)
    const fee = fees[Math.floor(r() * fees.length)]
    return {
      address: `mock-${kind}-${100 + i}`, name: `${pairs[i % pairs.length]} ${(fee * 100).toFixed(2)}%`, dex: dexes[i % dexes.length], fee, tvl, vol24,
      price: [150, 0.9, 0.00002, 2.1, 160, 150][i % 6], created: new Date(Date.now() - (20 + r() * 700) * 86400000).toISOString(),
      chg24: (r() - 0.5) * 0.18, txns24: Math.round(vol24 / (800 + r() * 3000)),
    }
  })
}
