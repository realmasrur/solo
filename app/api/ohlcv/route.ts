import { NextRequest, NextResponse } from 'next/server'
import { hasKey, poolOhlcv } from '@/lib/cg'
import { mockCandles } from '@/lib/mock'

export async function GET(req: NextRequest) {
  const pool = req.nextUrl.searchParams.get('pool') ?? ''
  try {
    const candles = !hasKey || pool.startsWith('mock-') ? mockCandles(pool) : await poolOhlcv(pool, 120)
    return NextResponse.json({ candles })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 })
  }
}
