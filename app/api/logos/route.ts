import { NextRequest, NextResponse } from 'next/server'
import { Logo, hasKey, mintLogos, symbolLogos } from '@/lib/cg'

// GET /api/logos?mints=<mint,mint>&symbols=<SOL,USDC>  ->  { logos: { [mintOrSYMBOL]: { url, symbol, name } } }
const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/, SYM = /^[A-Za-z0-9]{1,12}$/
const mem = new Map<string, { v: Logo | null; t: number }>()
const TTL = 24 * 3600e3, NEG = 30 * 60e3 // keep hits a day, misses 30 minutes

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const mints = [...new Set((sp.get('mints') ?? '').split(',').filter((m) => MINT.test(m)))].slice(0, 60)
  const symbols = [...new Set((sp.get('symbols') ?? '').split(',').filter((s) => SYM.test(s)).map((s) => s.toUpperCase()))].slice(0, 40)
  if (!hasKey) return NextResponse.json({ mock: true, logos: {} }) // no key: the UI falls back to letter badges

  const now = Date.now(), logos: Record<string, Logo> = {}, needM: string[] = [], needS: string[] = []
  for (const k of [...mints, ...symbols]) {
    const c = mem.get(k)
    if (c && now - c.t < (c.v ? TTL : NEG)) { if (c.v) logos[k] = c.v } else (MINT.test(k) ? needM : needS).push(k)
  }
  const [m, s] = await Promise.all([needM.length ? mintLogos(needM) : {}, needS.length ? symbolLogos(needS) : {}])
  const got: Record<string, Logo> = { ...m, ...s }
  for (const k of [...needM, ...needS]) mem.set(k, { v: got[k] ?? null, t: now })
  Object.assign(logos, got)
  return NextResponse.json({ logos }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } })
}
