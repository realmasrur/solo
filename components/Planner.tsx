import { Analyzed } from '@/lib/types'
import { runScenarios, curve } from '@/lib/scenarios'
import { boost } from '@/lib/clmm'
import { Card, Confidence, Num, Pill, Seg, usd, pct, Big } from './ui'
import OptimalRange from './OptimalRange'
import { PairLogo } from './TokenLogo'

export default function Planner({ a, capital, setCapital, w, setW, H, setH, autoRun }: { a: Analyzed; capital: number; setCapital: (n: number) => void; w: number; setW: (n: number) => void; H: number; setH: (n: number) => void; autoRun?: { hz: 30 | 90; n: number } }) {
  const s = a.stats, sigmaH = s.dailyVol * Math.sqrt(H)
  const rows = runScenarios(w, capital, s.feeApr, H, s.dailyVol)
  const pts = curve(w, s.feeApr, H, s.dailyVol)
  const X = (m: number) => 20 + ((m + 70) / 170) * 560, ys = pts.map((p) => p.y), lo = Math.min(...ys, -5), hi = Math.max(...ys, 5)
  const Y = (v: number) => 150 - ((v - lo) / (hi - lo)) * 130
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ')
  const auto = Math.min(0.5, Math.max(0.03, sigmaH * 1.5))
  const base = pts.find((p) => p.x === 0)?.y ?? 0

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <Card className="space-y-4 p-6">
        <div className="flex items-center gap-3"><PairLogo name={a.pool.name} base={a.pool.base} quote={a.pool.quote} size={32} /><div><div className="text-sm text-mute">Simulating</div><div className="font-medium">{a.pool.name} · <span className="capitalize">{a.pool.dex}</span></div></div></div>
        <Num label="Capital" value={capital} onChange={setCapital} suffix="USD" />
        <Num label="Range (± from entry price)" value={Math.round(w * 100)} onChange={(n) => setW(Math.min(0.9, Math.max(0.01, n / 100)))} suffix="%" />
        <div className="flex flex-wrap gap-2 text-sm">
          {[['Tight', 0.05], ['Balanced', 0.15], ['Wide', 0.4], ['Auto', auto]].map(([l, v]) => (
            <button key={l as string} onClick={() => setW(v as number)} className="rounded-xl bg-[#F1F1F2] px-3 py-1.5 hover:bg-accent-soft">{l} {Math.round((v as number) * 100)}%</button>
          ))}
        </div>
        <Seg value={`${H}d`} options={['7d', '30d', '90d']} onChange={(v) => setH(parseInt(v))} />
        <div className="rounded-2xl bg-[#F6F6F6] p-4 text-xs leading-relaxed text-mute">
          <b className="text-ink">Assumptions.</b> Fee APR {pct(s.feeApr, 0)} from the last 30d of CoinGecko volume × {pct(a.pool.fee, 2)} fee ÷ current TVL. Your ±{Math.round(w * 100)}% range earns {boost(w).toFixed(1)}× a full-range LP only while price is inside it. No slippage on entry/exit, no rebalancing, no gas, TVL held constant.
        </div>
      </Card>
      <div className="space-y-4">
        <OptimalRange a={a} w={w} H={H} onUse={setW} autoRun={autoRun} />
        <Card className="p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <Big sub={`Sideways market, ${H} days`}>{usd(capital * base / 100)}</Big>
            <div className="flex flex-wrap gap-2"><Confidence c={s.confidence} /><Pill tone="sky">{s.avgDaysInRange.toFixed(0)} of {H} days in range historically</Pill><Pill tone={s.pctWindowsOut > 0.4 ? 'down' : 'gray'}>{pct(s.pctWindowsOut, 0)} ended out of range</Pill></div>
          </div>
          <svg viewBox="0 0 600 175" className="mt-4 w-full">
            <rect x={X(-w * 100)} y="10" width={X(w * 100) - X(-w * 100)} height="140" fill="#E8590C" opacity=".07" />
            <line x1="20" x2="580" y1={Y(0)} y2={Y(0)} stroke="#ccc" strokeDasharray="4 4" />
            <path d={path} fill="none" stroke="#E8590C" strokeWidth="2.5" />
            {[-50, 0, 50, 100].map((m) => <text key={m} x={X(m)} y="168" fontSize="10" fill="#8A8F98" textAnchor="middle">{m > 0 ? '+' : ''}{m}%</text>)}
          </svg>
          <div className="text-xs text-mute">Net P&L (fees + IL vs holding) as % of capital, by price at end of the period. Shaded = your range.</div>
        </Card>
        <div className="space-y-2 md:hidden">
          {rows.map(({ s: sc, r }) => (
            <Card key={sc.name} className="p-4">
              <div className="flex items-center justify-between gap-2"><div className="text-sm font-medium">{sc.name}</div><div className={`font-medium ${r.net >= 0 ? 'text-up' : 'text-down'}`}>{r.net < 0 ? '-' : ''}{usd(Math.abs(r.net))}</div></div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-mute"><span>In range {r.inDays.toFixed(0)}d</span><span>Fees <b className="text-up">{usd(r.fees)}</b></span><span>IL <b className="text-down">{usd(Math.abs(r.il))}</b></span>{r.outAtEnd && <Pill tone="down">left behind</Pill>}</div>
            </Card>
          ))}
        </div>
        <Card className="hidden overflow-x-auto p-2 md:block">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-xs text-mute"><tr>{['Price path', 'In range', 'Fees', 'IL', 'Net'].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>{rows.map(({ s: sc, r }) => (
              <tr key={sc.name} className="border-t border-line">
                <td className="px-4 py-3 font-medium">{sc.name}{r.outAtEnd && <span className="ml-2"><Pill tone="down">left behind</Pill></span>}</td>
                <td className="px-4">{r.inDays.toFixed(0)}d</td><td className="px-4 text-up">{usd(r.fees)}</td>
                <td className="px-4 text-down">{usd(Math.abs(r.il))}</td>
                <td className={`px-4 font-medium ${r.net >= 0 ? 'text-up' : 'text-down'}`}>{r.net < 0 ? '-' : ''}{usd(Math.abs(r.net))}</td>
              </tr>))}</tbody>
          </table>
        </Card>
      </div>
    </div>
  )
}
