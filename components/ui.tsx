import React from 'react'
import type { PoolStats } from '@/lib/types'

export const usd = (n: number) => n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}K` : `$${n.toFixed(0)}`
export const pct = (n: number, d = 1) => `${n >= 0 ? '' : '-'}${Math.abs(n * 100).toFixed(d)}%`

export const Card = ({ children, className = '', id }: { children: React.ReactNode; className?: string; id?: string }) => (
  <div id={id} className={`rounded-3xl bg-white shadow-card border border-black/5 ${className}`}>{children}</div>
)
export const Pill = ({ tone = 'gray', children }: { tone?: 'gray' | 'up' | 'down' | 'accent' | 'sky'; children: React.ReactNode }) => {
  const t = { gray: 'bg-[#F1F1F2] text-mute', up: 'bg-up-soft text-up', down: 'bg-down-soft text-down', accent: 'bg-accent-soft text-accent', sky: 'bg-sky-soft text-sky' }[tone]
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${t}`}>{children}</span>
}
export const Big = ({ children, sub }: { children: React.ReactNode; sub?: string }) => (
  <div><div className="text-2xl font-medium tracking-tight sm:text-4xl">{children}</div>{sub && <div className="mt-1 text-xs text-mute">{sub}</div>}</div>
)
export const Seg = <T extends string>({ value, options, onChange }: { value: T; options: T[]; onChange: (v: T) => void }) => (
  <div className="inline-flex rounded-2xl bg-[#EDEDED] p-1">
    {options.map((o) => (
      <button key={o} onClick={() => onChange(o)} className={`whitespace-nowrap rounded-xl px-3.5 py-1.5 text-sm transition ${value === o ? 'bg-white shadow-sm font-medium' : 'text-mute'}`}>{o}</button>
    ))}
  </div>
)
export const Num = ({ label, value, onChange, suffix }: { label: string; value: number; onChange: (n: number) => void; suffix?: string }) => (
  <label className="block">
    <span className="text-xs text-mute">{label}</span>
    <div className="mt-1 flex items-center rounded-2xl bg-[#F6F6F6] px-4 py-2.5">
      <input type="number" value={Number.isFinite(value) ? value : ''} onChange={(e) => onChange(parseFloat(e.target.value))} className="w-full bg-transparent text-lg font-medium outline-none" />
      {suffix && <span className="text-sm text-mute">{suffix}</span>}
    </div>
  </label>
)
export function Spark({ data, color = '#E8590C', h = 56 }: { data: number[]; color?: string; h?: number }) {
  if (data.length < 2) return null
  const w = 240, min = Math.min(...data), max = Math.max(...data), rng = max - min || 1
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 4 - ((v - min) / rng) * (h - 8)])
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const id = `g${color.replace('#', '')}`
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" preserveAspectRatio="none" height={h}>
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".22" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} /><path d={line} fill="none" stroke={color} strokeWidth="2" />
    </svg>
  )
}

export const Confidence = ({ c }: { c: PoolStats['confidence'] }) => (
  <span title={c.note}><Pill tone={c.level === 'High' ? 'up' : c.level === 'Medium' ? 'accent' : 'down'}>{c.level} confidence</Pill></span>
)

export const LoadingMark = ({ children }: { children: React.ReactNode }) => (
  <div className="flex flex-col items-center gap-3 px-4 py-10 text-sm text-mute"><img src="/solo-mark.png" alt="" className="h-10 w-auto animate-pulse" />{children}</div>
)
