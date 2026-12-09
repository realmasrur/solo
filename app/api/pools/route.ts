import { NextRequest, NextResponse } from 'next/server'
import { hasKey, tokenPools } from '@/lib/cg'
import { mockPools } from '@/lib/mock'

export async function GET(req: NextRequest) {
  const mint = req.nextUrl.searchParams.get('mint') ?? ''
  const quote = req.nextUrl.searchParams.get('quote') ?? 'USDC'
  const base = req.nextUrl.searchParams.get('base') ?? 'SOL'
  if (!hasKey) return NextResponse.json({ mock: true, pools: mockPools(quote) })
  try {
    // Pages 1-3: pools ranked by volume; pages beyond the first surface thin / abandoned pools (the dead-pool pool).
    const pages = await Promise.all([1, 2, 3].map((p) => tokenPools(mint, p).catch(() => [])))
    const all = pages.flat().filter((p) => ['raydium', 'orca', 'meteora'].some((d) => p.dex.includes(d)))
    const pair = all.filter((p) => p.name.toUpperCase().includes(quote.toUpperCase()) && p.name.toUpperCase().includes(base.toUpperCase()))
    return NextResponse.json({ mock: false, pools: pair.slice(0, 14) })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 })
  }
}
