export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number }
export type Pool = { address: string; name: string; dex: string; fee: number; tvl: number; vol24: number; price: number; created: string | null; chg24?: number; txns24?: number; base?: string; quote?: string }
export type PoolStats = {
  feeApr: number; peakApr: number; consistency: number; dailyVol: number
  avgDaysInRange: number; pctWindowsOut: number; avgFees: number; avgIl: number; avgNet: number; worstNet: number
  status: 'active' | 'dying' | 'dead'; daysSinceActive: number; ilRegimes: { label: string; il: number }[]; windows: number
  confidence: { level: 'High' | 'Medium' | 'Low'; score: number; volume: number; volatility: number; note: string }
}
export type Analyzed = { pool: Pool; candles: Candle[]; stats: PoolStats }
export type Position = { id: string; pool: string; capital: number; lo: number; hi: number; entry: number }
