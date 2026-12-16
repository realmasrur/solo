'use client'
import { useEffect, useMemo, useState } from 'react'
import { Analyzed } from '@/lib/types'
import { backtestWidth, optimize, wLabel } from '@/lib/optimizer'
import { Card, Confidence, Seg, pct } from './ui'
import BorderBeam from './BorderBeam'

const Tile = ({ label, value, tone = '' }: { label: string; value: string; tone?: string }) => (
  <div className="rounded-2xl bg-[#F6F6F6] p-4"><div className="text-xs text-mute">{label}</div><div className={`mt-1 text-xl font-medium sm:text-2xl ${tone}`}>{value}</div></div>
)

export default function OptimalRange({ a, w, H, onUse, autoRun }: { a: Analyzed; w: number; H: number; onUse: (w: number) => void; autoRun?: { hz: 30 | 90; n: number } }) {
  const [open, setOpen] = useState(false)
  const [hz, setHz] = useState<30 | 90>(H === 90 ? 90 : 30)
  useEffect(() => { if (autoRun) { setHz(autoRun.hz); setOpen(true) } }, [autoRun?.n]) // eslint-disable-line
  const opt = useMemo(() => (open ? optimize(a.candles, a.pool, hz) : null), [open, a, hz])
  const mine = useMemo(() => backtestWidth(a.candles, a.pool, w, H), [a, w, H])
  const five = useMemo(() => backtestWidth(a.candles, a.pool, 0.05, H), [a, H])
  const best = opt?.best, fiveHz = opt?.results.find((r) => r.w === 0.05), full = opt?.results.find((r) => r.w === 'full')
  const maxAbs = Math.max(0.0001, ...(opt?.results.map((r) => Math.abs(r.net)) ?? [0]))
  const diff = best && fiveHz ? best.net - fiveHz.net : 0

  return (
    <>
      <BorderBeam active={!open}>
      <Card className="bg-gradient-to-br from-accent-soft via-white to-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 max-w-md"><div className="text-lg font-medium">Best historical setup</div><div className="text-sm text-mute">Backtests 7 range widths, from ±5% to full range, and finds the one that beat simply holding by the most.</div></div>
          <button onClick={() => setOpen(true)} className="rounded-2xl bg-accent px-6 py-3.5 text-sm font-medium text-white shadow-card transition hover:opacity-90">{open ? 'Re-run backtest' : 'Find optimal range'}</button>
        </div>
      </Card>
      </BorderBeam>

      {open && !opt && <Card className="p-6 text-sm text-mute">Not enough price history for a {hz}-day backtest ({a.candles.length} days found, at least {hz} needed).{hz === 90 && <button onClick={() => setHz(30)} className="ml-2 text-accent">Try 30 days</button>}</Card>}

      {opt && best && (
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><div className="text-xs text-mute">Best historical range · {hz}-day windows</div><div className="text-5xl font-medium tracking-tight sm:text-6xl">{wLabel(best.w)}</div></div>
            <div className="flex flex-col items-end gap-2"><Seg value={`${hz}d`} options={['30d', '90d']} onChange={(v) => setHz(parseInt(v) as 30 | 90)} /><Confidence c={a.stats.confidence} /></div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Tile label="Net return vs HODL" value={`${best.net >= 0 ? '+' : ''}${pct(best.net)}`} tone={best.net >= 0 ? 'text-up' : 'text-down'} />
            <Tile label="Days in range" value={`${best.days.toFixed(0)}/${hz}`} />
            <Tile label="Fee APR (in-range)" value={pct(best.aprInRange, 0)} />
            <Tile label="IL drag" value={pct(best.il)} tone="text-down" />
          </div>
          {best.net < 0 && <div className="mt-4 rounded-2xl bg-down-soft p-3 text-sm text-down">Even the best range lost to holding over this period. This pool may not be worth providing liquidity to right now.</div>}
          <ul className="mt-4 space-y-1.5 text-sm text-mute">
            {fiveHz && <li>{best.w === 0.05 ? '±5% was the best setup, so a tighter range paid off here.' : <>If you&rsquo;d used <b className="text-ink">±5%</b> instead: <b className="text-ink">{pct(fiveHz.net)}</b> vs {pct(best.net)}, in range {fiveHz.days.toFixed(0)}/{hz} days ({Math.abs(diff * 100).toFixed(1)} points {diff > 0 ? 'worse' : 'better'}).</>}</li>}
            {full && best.w !== 'full' && <li>Full range returned <b className="text-ink">{pct(full.net)}</b>, so concentrating {best.net > full.net ? 'added' : 'cost'} {Math.abs((best.net - full.net) * 100).toFixed(1)} points.</li>}
            <li>Beat holding in <b className="text-ink">{Math.round(best.winRate * 100)}%</b> of {best.windows} windows; worst window {pct(best.worst)}.</li>
          </ul>
          <div className="mt-5 space-y-2">
            {opt.results.map((r) => (
              <div key={String(r.w)} className="flex items-center gap-3 text-sm">
                <span className={`w-20 shrink-0 ${r.w === best.w ? 'font-medium text-accent' : ''}`}>{wLabel(r.w)}</span>
                <div className="relative h-2 flex-1 rounded-full bg-[#EEE]">
                  <div className={`absolute h-2 rounded-full ${r.net >= 0 ? 'bg-up' : 'bg-down'} ${r.w === best.w ? 'ring-2 ring-accent/40' : ''}`} style={{ left: r.net >= 0 ? '50%' : `${50 - (Math.abs(r.net) / maxAbs) * 50}%`, width: `${(Math.abs(r.net) / maxAbs) * 50}%` }} />
                  <div className="absolute left-1/2 top-[-2px] h-3 w-px bg-black/20" />
                </div>
                <span className={`w-16 shrink-0 text-right ${r.net >= 0 ? 'text-up' : 'text-down'}`}>{pct(r.net)}</span>
                <span className="hidden w-14 shrink-0 text-right text-xs text-mute sm:block">{r.days.toFixed(0)}/{hz}d</span>
              </div>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {best.w !== 'full' && <button onClick={() => onUse(best.w as number)} className="rounded-2xl bg-ink px-5 py-3 text-sm font-medium text-white">Use {wLabel(best.w)} in planner</button>}
            <p className="min-w-[200px] flex-1 text-xs leading-relaxed text-mute">{a.stats.confidence.note}. This is the best range in hindsight, not a forecast. Windows overlap, so the real sample is smaller than it looks.</p>
          </div>
        </Card>
      )}

      {mine && five && w !== 0.05 && (
        <Card className="flex flex-wrap items-center gap-x-3 gap-y-2 p-4 text-sm">
          <Confidence c={a.stats.confidence} />
          <span className="min-w-0 flex-1 text-mute">With your ±{Math.round(w * 100)}% range the average {H}-day window returned <b className={mine.net >= 0 ? 'text-up' : 'text-down'}>{pct(mine.net)}</b>. With ±5% instead: <b className={five.net >= 0 ? 'text-up' : 'text-down'}>{pct(five.net)}</b> ({five.days.toFixed(0)}/{H} days in range).</span>
        </Card>
      )}
    </>
  )
}
