import { NextResponse } from 'next/server'
import { DEX_IDS, dexPools, hasKey } from '@/lib/cg'
import { mockAllPools } from '@/lib/mock'

export async function GET() {
  if (!hasKey) return NextResponse.json({ mock: true, pools: mockAllPools() })
  try {
    const batches = await Promise.all(DEX_IDS.flatMap((d) => [1, 2].map((p) => dexPools(d, p).catch(() => []))))
    const seen = new Set<string>()
    const pools = batches.flat().filter((p) => p.tvl > 0 && !seen.has(p.address) && seen.add(p.address))
    return NextResponse.json({ mock: false, pools })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 })
  }
}
