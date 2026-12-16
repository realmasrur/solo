import { Analyzed } from '@/lib/types'
import { Card, Confidence, Pill, pct, usd } from './ui'
import { PairLogo } from './TokenLogo'

const tone = (s: string) => (s === 'active' ? 'up' : s === 'dying' ? 'accent' : 'down') as 'up' | 'accent' | 'down'

export default function PoolTable({ rows, selected, onSelect, w, H }: { rows: Analyzed[]; selected?: string; onSelect: (a: string) => void; w: number; H: number }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-baseline justify-between gap-1 px-4 pt-5 sm:px-6">
        <h2 className="text-lg font-medium">Pools for this pair</h2>
        <span className="text-xs text-mute">Backtest: ±{Math.round(w * 100)}% range, {H}-day windows</span>
      </div>
      <div className="hidden overflow-x-auto px-2 pb-3 pt-3 md:block">
        <table className="w-full min-w-[920px] text-sm">
          <thead className="text-left text-xs text-mute"><tr>
            {['Pool', 'Status', 'Confidence', 'TVL', 'Fee APR (30d)', 'Volume consistency', 'Days in range', 'IL @ normal move', 'Net / window'].map((h) => <th key={h} className="px-4 py-2 font-medium">{h}</th>)}
          </tr></thead>
          <tbody>
            {rows.map(({ pool, stats: s }) => (
              <tr key={pool.address} onClick={() => onSelect(pool.address)} className={`cursor-pointer border-t border-line transition hover:bg-[#FAFAFA] ${selected === pool.address ? 'bg-accent-soft/50' : ''}`}>
                <td className="px-4 py-3"><div className="flex items-center gap-3"><PairLogo name={pool.name} base={pool.base} quote={pool.quote} size={26} /><div><div className="font-medium">{pool.name}</div><div className="text-xs capitalize text-mute">{pool.dex}</div></div></div></td>
                <td className="px-4"><Pill tone={tone(s.status)}>{s.status}</Pill></td>
                <td className="px-4"><Confidence c={s.confidence} /></td>
                <td className="px-4">{usd(pool.tvl)}</td>
                <td className="px-4 font-medium">{pct(s.feeApr, 0)}</td>
                <td className="px-4"><div className="h-1.5 w-24 rounded-full bg-[#EEE]"><div className="h-1.5 rounded-full bg-sky" style={{ width: `${s.consistency * 100}%` }} /></div></td>
                <td className="px-4">{s.avgDaysInRange.toFixed(1)} / {H}</td>
                <td className="px-4 text-down">{pct(s.ilRegimes[1].il)}</td>
                <td className={`px-4 font-medium ${s.avgNet >= 0 ? 'text-up' : 'text-down'}`}>{pct(s.avgNet)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 divide-y divide-line md:hidden">
        {rows.map(({ pool, stats: s }) => (
          <button key={pool.address} onClick={() => onSelect(pool.address)} className={`block w-full p-4 text-left ${selected === pool.address ? 'bg-accent-soft/50' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5"><PairLogo name={pool.name} base={pool.base} quote={pool.quote} size={28} /><div className="min-w-0"><div className="truncate font-medium">{pool.name}</div><div className="text-xs capitalize text-mute">{pool.dex} · {usd(pool.tvl)} TVL</div></div></div>
              <div className="flex flex-col items-end gap-1"><Pill tone={tone(s.status)}>{s.status}</Pill><Confidence c={s.confidence} /></div>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
              <div><div className="text-xs text-mute">Fee APR</div><b>{pct(s.feeApr, 0)}</b></div>
              <div><div className="text-xs text-mute">In range</div>{s.avgDaysInRange.toFixed(0)}/{H}d</div>
              <div><div className="text-xs text-mute">Net / window</div><b className={s.avgNet >= 0 ? 'text-up' : 'text-down'}>{pct(s.avgNet)}</b></div>
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-[#EEE]"><div className="h-1.5 rounded-full bg-sky" style={{ width: `${s.consistency * 100}%` }} /></div>
            <div className="mt-1 text-xs text-mute">Volume consistency · IL at a normal move {pct(s.ilRegimes[1].il)}</div>
          </button>
        ))}
      </div>
    </Card>
  )
}
