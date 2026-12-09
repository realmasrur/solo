// Server-only CoinGecko onchain (GeckoTerminal) client. The API key never reaches the browser.
import { Candle, Pool } from './types'

const KEY = process.env.COINGECKO_API_KEY
const PRO = (process.env.COINGECKO_PLAN ?? 'pro') === 'pro'
const BASE = PRO ? 'https://pro-api.coingecko.com/api/v3/onchain' : 'https://api.coingecko.com/api/v3/onchain'
export const hasKey = !!KEY

async function cg<T = any>(path: string): Promise<T> {
  const r = await fetch(BASE + path, { headers: { accept: 'application/json', [PRO ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key']: KEY! }, next: { revalidate: 300 } })
  if (!r.ok) throw new Error(`CoinGecko ${r.status} on ${path}`)
  return r.json()
}

const feeFromName = (name: string) => { const m = name.match(/(\d+(?:\.\d+)?)\s*%/); return m ? parseFloat(m[1]) / 100 : 0.0025 }
const mapPool = (p: any): Pool => {
  const a = p.attributes, t = a.transactions?.h24, c = a.price_change_percentage?.h24
  return {
    address: a.address, name: a.name, dex: p.relationships?.dex?.data?.id ?? 'unknown', fee: feeFromName(a.name),
    tvl: +a.reserve_in_usd || 0, vol24: +a.volume_usd?.h24 || 0, price: +a.base_token_price_usd || 0, created: a.pool_created_at ?? null,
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
