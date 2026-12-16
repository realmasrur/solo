'use client'
import { Action, Block, Cell, Chart } from '@/lib/ask'
import { PairLogo } from '../TokenLogo'

const tone = (t?: Cell['tone']) => (t === 'up' ? 'text-up' : t === 'down' ? 'text-down' : t === 'accent' ? 'text-accent' : t === 'mute' ? 'text-mute' : '')
const COLORS = ['#E8590C', '#3B82F6', '#16A34A', '#8A8F98']

function ChartView({ c }: { c: Chart }) {
  if (c.kind === 'bars') {
    const max = Math.max(0.01, ...c.items.map((i) => Math.abs(i.value)))
    return (
      <div className="rounded-2xl bg-[#F6F6F6] p-3">
        <div className="space-y-1.5">
          {c.items.map((i) => (
            <div key={i.label} className="flex items-center gap-2 text-xs">
              <span className="w-24 shrink-0 truncate text-mute sm:w-32">{i.label}</span>
              <div className="relative h-2 flex-1 rounded-full bg-white">
                <div className={`absolute h-2 rounded-full ${i.value >= 0 ? 'bg-up' : 'bg-down'}`} style={{ left: i.value >= 0 ? '50%' : `${50 - (Math.abs(i.value) / max) * 50}%`, width: `${(Math.abs(i.value) / max) * 50}%` }} />
                <div className="absolute left-1/2 top-[-2px] h-3 w-px bg-black/20" />
              </div>
              <span className={`w-14 shrink-0 text-right font-medium ${i.value >= 0 ? 'text-up' : 'text-down'}`}>{i.value >= 0 ? '+' : '−'}{Math.abs(i.value).toFixed(1)}%</span>
            </div>
          ))}
        </div>
        <div className="mt-2 text-[11px] text-mute">{c.note}</div>
      </div>
    )
  }
  const W = 320, H = 130, L = 30, R = 8, T = 8, B = 20
  if (c.kind === 'decay') {
    const N = c.series[0].pts.length - 1
    const x = (i: number) => L + (i / N) * (W - L - R), y = (v: number) => T + (1 - Math.min(100, v) / 100) * (H - T - B)
    return (
      <div className="rounded-2xl bg-[#F6F6F6] p-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Volume decay after peak">
          <title>Volume as a percent of peak, by days since the peak</title>
          {[0, 50, 100].map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e4e4e4" /><text x={L - 4} y={y(v) + 3} fontSize="8" textAnchor="end" fill="#8A8F98">{v}%</text></g>)}
          <line x1={L} x2={W - R} y1={y(15)} y2={y(15)} stroke="#DC2626" strokeDasharray="3 3" opacity=".6" />
          {c.series.map((s, k) => <path key={s.name} className="draw" pathLength={1} d={s.pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} fill="none" stroke={COLORS[k % 4]} strokeWidth="2" strokeLinejoin="round" />)}
          <text x={W / 2} y={H - 4} fontSize="8" textAnchor="middle" fill="#8A8F98">days since peak</text>
        </svg>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-mute">{c.series.map((s, k) => <span key={s.name} className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: COLORS[k % 4] }} />{s.name}</span>)}</div>
        <div className="mt-1 text-[11px] text-mute">{c.note}</div>
      </div>
    )
  }
  const n = c.pts.length - 1, x = (i: number) => L + (i / Math.max(1, n)) * (W - L - R), y = (v: number) => T + (1 - v) * (H - T - B)
  const line = c.pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  return (
    <div className="rounded-2xl bg-[#F6F6F6] p-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Volume timeline">
        <title>Daily volume after the pool peaked</title>
        <defs><linearGradient id="tl" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#E8590C" stopOpacity=".25" /><stop offset="1" stopColor="#E8590C" stopOpacity="0" /></linearGradient></defs>
        <path d={`${line} L${x(n)},${y(0)} L${x(0)},${y(0)} Z`} fill="url(#tl)" />
        <path className="draw" pathLength={1} d={line} fill="none" stroke="#E8590C" strokeWidth="2" strokeLinejoin="round" />
        {c.marker != null && <g><line x1={x(c.marker)} x2={x(c.marker)} y1={T} y2={y(0)} stroke="#DC2626" strokeDasharray="3 3" /><text x={Math.min(x(c.marker) + 4, W - 60)} y={T + 9} fontSize="9" fill="#DC2626">volume died · day {c.marker + 1}</text></g>}
        <text x={W / 2} y={H - 4} fontSize="8" textAnchor="middle" fill="#8A8F98">days</text>
      </svg>
      <div className="mt-1 text-[11px] text-mute">{c.note}</div>
    </div>
  )
}

export default function BlockView({ b, onAction, onSuggest, showFollow }: { b: Block; onAction: (a: Action) => void; onSuggest: (q: string) => void; showFollow?: boolean }) {
  return (
    <div className="space-y-3">
      <p className="text-[15px] font-medium leading-snug">{b.text}</p>
      {b.metrics && <div className="grid grid-cols-2 gap-2">{b.metrics.map((m) => <div key={m.label} className="rounded-2xl bg-[#F6F6F6] p-3"><div className="text-[11px] text-mute">{m.label}</div><div className={`mt-0.5 text-lg font-medium ${tone(m.value.tone)}`}>{m.value.t}</div></div>)}</div>}
      {b.cards && (
        <div className="grid gap-2 sm:grid-cols-2">
          {b.cards.map((c) => (
            <div key={c.id} className={`rounded-2xl border p-3 ${c.winner ? 'border-accent/40 bg-accent-soft/40' : 'border-line bg-white'}`}>
              <div className="flex items-start justify-between gap-2"><div className="flex items-center gap-2">{c.pool && <PairLogo name={c.pool.name} base={c.pool.base} quote={c.pool.quote} size={24} />}<div><div className="font-medium">{c.title}</div><div className="text-[11px] text-mute">{c.sub}</div></div></div>{c.winner && <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-medium text-white">Better</span>}</div>
              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">{c.stats.map((s) => <div key={s.label}><div className="text-mute">{s.label}</div><div className={`font-medium ${tone(s.value.tone)}`}>{s.value.t}</div></div>)}</div>
            </div>
          ))}
        </div>
      )}
      {b.list && (
        <ol className="space-y-2">
          {b.list.map((i) => (
            <li key={i.id}>
              <button onClick={() => onAction({ label: '', kind: 'planner', ids: [i.id] })} className="flex w-full gap-3 rounded-2xl border border-line bg-white p-3 text-left hover:bg-[#FAFAFA]">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-medium text-accent">{i.rank}</span>
                <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center justify-between gap-1"><span className="flex items-center gap-1.5 font-medium">{i.pool && <PairLogo name={i.pool.name} base={i.pool.base} quote={i.pool.quote} size={20} />}{i.title}</span><span className={`text-xs font-medium ${tone(i.badge.tone)}`}>{i.badge.t}</span></span><span className="block text-[11px] text-mute">{i.sub}</span><span className="mt-1 block text-xs leading-relaxed">{i.reason}</span></span>
              </button>
            </li>
          ))}
        </ol>
      )}
      {b.table && (
        <div className="overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[460px] text-xs">
            <thead className="bg-[#F8F8F8] text-left text-mute"><tr>{b.table.cols.map((c) => <th key={c} className="px-3 py-2 font-medium">{c}</th>)}</tr></thead>
            <tbody>
              {b.table.rows.map((r, i) => (
                <tr key={b.table!.ids[i]} onClick={() => onAction({ label: '', kind: 'planner', ids: [b.table!.ids[i]] })} className="cursor-pointer border-t border-line hover:bg-[#FAFAFA]">
                  {r.map((c, j) => <td key={j} className={`px-3 py-2.5 ${j === 0 ? 'font-medium' : tone(c.tone)}`}><div className="flex items-center gap-2">{j === 0 && c.pool && <PairLogo name={c.pool.name} base={c.pool.base} quote={c.pool.quote} size={20} />}<div>{c.t}{c.sub && <div className="text-[11px] font-normal text-mute">{c.sub}</div>}</div></div></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {b.chart && <ChartView c={b.chart} />}
      {b.actions.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {b.actions.map((a, i) => <button key={a.label + i} onClick={() => onAction(a)} className={`rounded-full px-3.5 py-2 text-xs font-medium ${i === 0 ? 'bg-accent text-white' : 'border border-black/10 bg-white hover:bg-[#F4F4F4]'}`}>{a.label}</button>)}
        </div>
      )}
      {showFollow && b.followups && (
        <div className="border-t border-line pt-3">
          <div className="mb-2 text-[11px] text-mute">Ask next</div>
          <div className="flex flex-wrap gap-2">{b.followups.map((f) => <button key={f} onClick={() => onSuggest(f)} className="rounded-full border border-black/10 bg-white px-3 py-1.5 text-left text-xs hover:bg-[#F4F4F4]">{f}</button>)}</div>
        </div>
      )}
      {b.suggest && <div className="flex flex-col items-start gap-2">{b.suggest.map((s) => <button key={s} onClick={() => onSuggest(s)} className="rounded-full border border-black/10 bg-white px-3.5 py-2 text-left text-xs hover:bg-[#F4F4F4]">{s}</button>)}</div>}
    </div>
  )
}
