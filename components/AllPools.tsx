'use client'
import { useMemo, useState } from 'react'
import { Pool } from '@/lib/types'
import { Card, LoadingMark, Pill, Big, pct, usd } from './ui'
import Dropdown from './Dropdown'
import { PairLogo } from './TokenLogo'

const SORTS = [
  { value: 'tvl', label: 'TVL' }, { value: 'vol24', label: '24h volume' }, { value: 'apr', label: 'Est. fee APR' },
  { value: 'chg', label: '24h change' }, { value: 'new', label: 'Newest' },
]
const MIN_TVL = [{ value: '0', label: 'Any' }, { value: '1e4', label: '> $10K' }, { value: '1e5', label: '> $100K' }, { value: '1e6', label: '> $1M' }]
const DEX_OPTS = [{ value: 'all', label: 'All DEXes' }, { value: 'raydium', label: 'Raydium' }, { value: 'orca', label: 'Orca' }, { value: 'meteora', label: 'Meteora' }]

const apr = (p: Pool) => Math.min(20, (p.vol24 * p.fee) / Math.max(p.tvl, 1) * 365)
const price = (n: number) => (n === 0 ? '—' : n < 0.01 ? n.toPrecision(3) : n < 1 ? n.toFixed(4) : n.toFixed(2))
const age = (c: string | null) => { if (!c) return '—'; const d = (Date.now() - Date.parse(c)) / 86400000; return d < 365 ? `${Math.max(1, Math.round(d))}d` : `${(d / 365).toFixed(1)}y` }
const pair = (p: Pool) => p.name.replace(/\s*\d+(\.\d+)?%$/, '')

export default function AllPools({ pools, loading, busy, onAnalyze }: { pools: Pool[]; loading: boolean; busy: string | null; onAnalyze: (p: Pool) => void }) {
  const [q, setQ] = useState(''); const [dex, setDex] = useState('all'); const [sort, setSort] = useState('tvl'); const [min, setMin] = useState('0'); const [n, setN] = useState(25)
  const rows = useMemo(() => {
    const f = pools.filter((p) => (dex === 'all' || p.dex.includes(dex)) && p.tvl >= +min && (!q || `${p.name} ${p.address}`.toLowerCase().includes(q.toLowerCase())))
    const key: Record<string, (p: Pool) => number> = { tvl: (p) => p.tvl, vol24: (p) => p.vol24, apr, chg: (p) => p.chg24 ?? -9, new: (p) => (p.created ? Date.parse(p.created) : 0) }
    return f.sort((a, b) => key[sort](b) - key[sort](a))
  }, [pools, q, dex, sort, min])
  const tvl = rows.reduce((s, p) => s + p.tvl, 0), vol = rows.reduce((s, p) => s + p.vol24, 0)
  const AnalyzeBtn = ({ p, full }: { p: Pool; full?: boolean }) => (
    <button onClick={() => onAnalyze(p)} disabled={busy === p.address} className={`rounded-xl bg-accent-soft px-3 py-2 text-xs font-medium text-accent hover:bg-accent hover:text-white disabled:opacity-50 ${full ? 'w-full' : ''}`}>{busy === p.address ? '…' : 'Analyze'}</button>
  )
  const msg = loading ? 'Loading pools…' : rows.length === 0 ? 'No pools match these filters.' : ''

  return (
    <div className="space-y-4">
      <div id="tour-stats" className="grid grid-cols-3 gap-2 sm:gap-4">
        <Card className="p-4 sm:p-6"><Big sub="Pools">{rows.length}</Big></Card>
        <Card className="p-4 sm:p-6"><Big sub="Liquidity (TVL)">{usd(tvl)}</Big></Card>
        <Card className="p-4 sm:p-6"><Big sub="24h volume">{usd(vol)}</Big></Card>
      </div>
      <Card id="tour-filters" className="relative z-10 flex flex-wrap items-center gap-2 p-3 sm:gap-3 sm:p-4">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search pair or pool address" className="w-full rounded-2xl bg-[#F6F6F6] px-4 py-2.5 text-sm outline-none sm:w-auto sm:min-w-[200px] sm:flex-1" />
        <Dropdown className="min-w-[130px] flex-1 sm:flex-none" value={dex} options={DEX_OPTS} onChange={setDex} />
        <Dropdown className="min-w-[130px] flex-1 sm:flex-none" value={min} options={MIN_TVL} onChange={setMin} prefix="TVL" />
        <Dropdown className="min-w-[130px] flex-1 sm:flex-none" value={sort} options={SORTS} onChange={setSort} prefix="Sort" align="right" />
      </Card>
      <Card id="tour-table" className="overflow-hidden">
        {loading ? <LoadingMark>Loading pools…</LoadingMark> : msg && <div className="px-4 py-10 text-center text-sm text-mute">{msg}</div>}
        {/* Desktop table */}
        <div className="hidden overflow-x-auto px-2 pb-3 pt-2 md:block">
          <table className="w-full min-w-[1040px] text-sm">
            <thead className="text-left text-xs text-mute"><tr>
              {['Pool', 'Fee', 'Price', '24h', 'Volume 24h', 'TVL', 'Turnover', 'Est. fee APR', 'Txns 24h', 'Age', ''].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}
            </tr></thead>
            <tbody>
              {rows.slice(0, n).map((p) => (
                <tr key={p.address} className="border-t border-line hover:bg-[#FAFAFA]">
                  <td className="px-4 py-3"><div className="flex items-center gap-3"><PairLogo name={p.name} base={p.base} quote={p.quote} size={26} /><div><div className="font-medium">{pair(p)}</div><div className="text-xs capitalize text-mute">{p.dex}</div></div></div></td>
                  <td className="px-4">{pct(p.fee, 2)}</td>
                  <td className="px-4">${price(p.price)}</td>
                  <td className={`px-4 ${(p.chg24 ?? 0) >= 0 ? 'text-up' : 'text-down'}`}>{p.chg24 == null ? '—' : pct(p.chg24)}</td>
                  <td className="px-4">{usd(p.vol24)}</td>
                  <td className="px-4">{usd(p.tvl)} {p.tvl < 1e4 && <Pill tone="accent">thin</Pill>}</td>
                  <td className="px-4">{(p.vol24 / Math.max(p.tvl, 1)).toFixed(1)}×</td>
                  <td className="px-4 font-medium">{pct(apr(p), 0)}</td>
                  <td className="px-4">{p.txns24 == null ? '—' : p.txns24.toLocaleString()}</td>
                  <td className="px-4">{age(p.created)}</td>
                  <td className="px-4 text-right"><AnalyzeBtn p={p} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Mobile cards */}
        <div className="divide-y divide-line md:hidden">
          {rows.slice(0, n).map((p) => (
            <div key={p.address} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5"><PairLogo name={p.name} base={p.base} quote={p.quote} size={28} /><div className="min-w-0"><div className="truncate font-medium">{pair(p)}</div><div className="text-xs capitalize text-mute">{p.dex} · {pct(p.fee, 2)} fee · {age(p.created)}</div></div></div>
                <div className="text-right"><div className="font-medium">{pct(apr(p), 0)}</div><div className="text-xs text-mute">est. APR</div></div>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
                <div><div className="text-xs text-mute">TVL</div>{usd(p.tvl)}</div>
                <div><div className="text-xs text-mute">Volume 24h</div>{usd(p.vol24)}</div>
                <div><div className="text-xs text-mute">24h</div><span className={(p.chg24 ?? 0) >= 0 ? 'text-up' : 'text-down'}>{p.chg24 == null ? '—' : pct(p.chg24)}</span></div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-xs text-mute">{(p.vol24 / Math.max(p.tvl, 1)).toFixed(1)}× turnover {p.tvl < 1e4 && <Pill tone="accent">thin</Pill>}</span>
                <AnalyzeBtn p={p} />
              </div>
            </div>
          ))}
        </div>
        {rows.length > n && <div className="border-t border-line p-3 text-center"><button onClick={() => setN(n + 25)} className="rounded-xl bg-[#F1F1F2] px-4 py-2 text-sm">Show more ({rows.length - n} left)</button></div>}
      </Card>
      <p className="text-xs text-mute">Est. fee APR is a 24h snapshot (volume × fee ÷ TVL × 365) and swings a lot day to day. Use Analyze for the 30-day backtest, including time in range and IL.</p>
    </div>
  )
}
