// Server-only CoinGecko onchain (GeckoTerminal) client. The API key never reaches the browser.
import { Candle, Pool } from './types'
import { COIN_IDS } from './tokens'

const KEY = process.env.COINGECKO_API_KEY
const PRO = (process.env.COINGECKO_PLAN ?? 'pro') === 'pro'
const BASE = PRO ? 'https://pro-api.coingecko.com/api/v3/onchain' : 'https://api.coingecko.com/api/v3/onchain'
export const hasKey = !!KEY
const CORE = PRO ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3'
async function core<T = any>(path: string, ttl = 86400): Promise<T> {
  const r = await fetch(CORE + path, { headers: { accept: 'application/json', [PRO ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key']: KEY! }, next: { revalidate: ttl } })
  if (!r.ok) throw new Error(`CoinGecko ${r.status} on ${path}`)
  return r.json()
}

async function cg<T = any>(path: string, ttl = 300): Promise<T> {
  const r = await fetch(BASE + path, { headers: { accept: 'application/json', [PRO ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key']: KEY! }, next: { revalidate: ttl } })
  if (!r.ok) throw new Error(`CoinGecko ${r.status} on ${path}`)
  return r.json()
}

const feeFromName = (name: string) => { const m = name.match(/(\d+(?:\.\d+)?)\s*%/); return m ? parseFloat(m[1]) / 100 : 0.0025 }
const mapPool = (p: any): Pool => {
  const a = p.attributes, t = a.transactions?.h24, c = a.price_change_percentage?.h24
  return {
    address: a.address, name: a.name, dex: p.relationships?.dex?.data?.id ?? 'unknown', fee: feeFromName(a.name),
    tvl: +a.reserve_in_usd || 0, vol24: +a.volume_usd?.h24 || 0, price: +a.base_token_price_usd || 0, created: a.pool_created_at ?? null,
    base: p.relationships?.base_token?.data?.id?.replace(/^solana_/, ''), quote: p.relationships?.quote_token?.data?.id?.replace(/^solana_/, ''),
    chg24: c != null ? +c / 100 : undefined, txns24: t ? (+t.buys || 0) + (+t.sells || 0) : undefined,
  }
}

export async function tokenPools(mint: string, page = 1): Promise<Pool[]> {
  const j = await cg(`/networks/solana/tokens/${mint}/pools?page=${page}&sort=h24_volume_usd_desc`)
  return (j.data ?? []).map(mapPool)
}
// Dex ids can differ by plan/time: list them with GET /networks/solana/dexes if one returns nothing.
export const DEX_IDS = ['raydium', 'raydium-clmm', 'orca', 'meteora', 'meteora-dlmm']
export async function dexPools(dex: string, page = 1): Promise<Pool[]> {
  const j = await cg(`/networks/solana/dexes/${dex}/pools?page=${page}`)
  return (j.data ?? []).map(mapPool)
}

export async function poolOhlcv(address: string, days = 120): Promise<Candle[]> {
  const j = await cg(`/networks/solana/pools/${address}/ohlcv/day?aggregate=1&limit=${days}&currency=usd`)
  const list: number[][] = j.data?.attributes?.ohlcv_list ?? []
  return list.map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v })).sort((a, b) => a.t - b.t)
}

// ---- Token logos (server only; the Pro key never reaches the browser) ----
export type Logo = { url: string; symbol?: string; name?: string }
const good = (u: unknown): u is string => typeof u === 'string' && u.startsWith('https://') && !u.includes('missing')

/** Solana mint -> logo. Batches the onchain multi-token endpoint (30 per call), then falls back to the coins API by contract. */
export async function mintLogos(mints: string[]): Promise<Record<string, Logo>> {
  const out: Record<string, Logo> = {}
  for (let i = 0; i < mints.length; i += 30) {
    try {
      const j = await cg(`/networks/solana/tokens/multi/${mints.slice(i, i + 30).join(',')}`, 86400)
      for (const t of j.data ?? []) { const a = t.attributes; if (a && good(a.image_url)) out[a.address] = { url: a.image_url, symbol: a.symbol, name: a.name } }
    } catch { /* rate limit or bad batch: fall through to the fallback below */ }
  }
  for (const m of mints.filter((x) => !out[x]).slice(0, 6)) {
    try { const j = await core(`/coins/solana/contract/${m}`); const u = j?.image?.small ?? j?.image?.large; if (good(u)) out[m] = { url: u, symbol: j.symbol?.toUpperCase(), name: j.name } } catch { /* no logo */ }
  }
  return out
}

/** Symbol -> logo for well-known tokens (one /coins/markets call). Keys are upper-case symbols. */
export async function symbolLogos(symbols: string[]): Promise<Record<string, Logo>> {
  const byId = new Map<string, string>(); symbols.forEach((s) => COIN_IDS[s] && byId.set(COIN_IDS[s], s))
  if (!byId.size) return {}
  const out: Record<string, Logo> = {}
  try {
    const j: any[] = await core(`/coins/markets?vs_currency=usd&ids=${[...byId.keys()].join(',')}&per_page=250&sparkline=false`)
    for (const c of j) { const s = byId.get(c.id); if (s && good(c.image)) out[s] = { url: c.image, symbol: s, name: c.name } }
  } catch { /* no logos */ }
  return out
}
