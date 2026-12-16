import { Analyzed } from '@/lib/types'
import { Card, Confidence, Pill, Spark, pct, Big } from './ui'
import { postMortem } from '@/lib/optimizer'
import { PairLogo } from './TokenLogo'

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)

export default function DeadPools({ rows, H }: { rows: Analyzed[]; H: number }) {
  const alive = rows.filter((r) => r.stats.status === 'active')
  const failed = rows.filter((r) => r.stats.status !== 'active')
  const traps = alive.filter((r) => r.stats.feeApr > 0.5 && r.stats.avgNet < 0)
  const survivorNet = avg(alive.map((r) => r.stats.avgNet)), allNet = avg(rows.map((r) => r.stats.avgNet))
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-6"><Big sub={`Avg net per ${H}d window, survivors only`}>{pct(survivorNet)}</Big></Card>
        <Card className="p-6"><Big sub="Same, including dying + dead pools">{pct(allNet)}</Big></Card>
        <Card className="p-6"><Big sub="Survivorship bias you would have missed"><span className="text-accent">{pct(survivorNet - allNet)}</span></Big></Card>
      </div>
      {[...failed, ...traps].length === 0 && <Card className="p-6 text-sm text-mute">No dead, dying or fee-trap pools found for this pair.</Card>}
      <div className="grid gap-4 md:grid-cols-2">
        {[...failed, ...traps].map(({ pool, stats: s, candles }) => { const pm = postMortem(pool, candles, Math.max(14, H)); return (
          <Card key={pool.address} className="p-6">
            <div className="flex items-start justify-between"><div className="flex items-center gap-3"><PairLogo name={pool.name} base={pool.base} quote={pool.quote} size={28} /><div><div className="font-medium">{pool.name}</div><div className="text-xs capitalize text-mute">{pool.dex}</div></div></div>
              <Pill tone={s.status === 'dead' ? 'down' : 'accent'}>{s.status === 'active' ? 'fee trap' : s.status}</Pill></div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
              <div><div className="text-xs text-mute">Peak fee APR</div><div className="text-xl font-medium">{pct(s.peakApr, 0)}</div></div>
              <div><div className="text-xs text-mute">Now</div><div className="text-xl font-medium">{pct(s.feeApr, 0)}</div></div>
              <div><div className="text-xs text-mute">Days in range</div><div className="text-xl font-medium">{s.avgDaysInRange.toFixed(0)}/{H}</div></div>
            </div>
            <div className="mt-3"><Spark data={candles.map((c) => c.v)} color="#DC2626" /></div>
            <p className="mt-2 text-xs leading-relaxed text-mute">
              {s.status === 'dead' ? `No volume for ${s.daysSinceActive.toFixed(0)} days. ` : s.status === 'dying' ? 'Volume is below 10% of its peak. ' : 'High headline APR, but price kept leaving the range. '}
              Avg net per window: <b className={s.avgNet < 0 ? 'text-down' : 'text-up'}>{pct(s.avgNet)}</b>, worst {pct(s.worstNet)}.
            </p>
            {pm && (
              <div className="mt-3 rounded-2xl bg-[#F6F6F6] p-4 text-sm leading-relaxed">
                <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs font-medium text-mute">Post-mortem: opened at its peak <Confidence c={s.confidence} /></div>
                <p className={pm.best.net < 0 ? 'text-down' : 'text-ink'}>{pm.message}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-mute">
                  <div>Best range<div className="text-sm font-medium text-ink">{pm.best.label}</div></div>
                  <div>Net vs HODL<div className={`text-sm font-medium ${pm.best.net < 0 ? 'text-down' : 'text-up'}`}>{pct(pm.best.net)}</div></div>
                  <div>{pm.feeShareBefore != null ? 'Fees before collapse' : 'Days in range'}<div className="text-sm font-medium text-ink">{pm.feeShareBefore != null ? pct(pm.feeShareBefore, 0) : `${pm.best.days.toFixed(0)}/${pm.H}`}</div></div>
                </div>
              </div>
            )}
          </Card>
        )})}
      </div>
    </div>
  )
}
