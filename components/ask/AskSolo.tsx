'use client'
import { useEffect, useRef, useState } from 'react'
import { ThinkingOrb } from 'thinking-orbs'
import { Action, Block, answer, compareBlock, short, surviveBlock } from '@/lib/ask'
import { Row, loadUniverse } from '@/lib/askData'
import BorderBeam from '../BorderBeam'
import BlockView from './Blocks'

type Msg = { id: number; role: 'user' | 'ai'; text?: string; block?: Block; pending?: boolean }
const PLACEHOLDERS = ['Ask anything about these pools…', 'Which pools beat HODL last month?', 'Show me low-risk high-fee pools…']
const STEPS = ['Reading pool data…', 'Running backtests…', 'Checking risk and ranges…', 'Writing the answer…']
const SUGGESTIONS = [
  'Which pools beat HODL last month?',
  'Safest high volume SOL pairs right now',
  'Which pools died after good early volume?',
  'Best range for SOL/USDC on Orca last 90 days',
  'Compare Raydium vs Orca SOL/USDC for a $10k position',
  'Show me low-risk high-fee pools',
  'Show pools that beat HODL over 30 days with less than 10% IL',
  'Which pools have the most volume today?',
  'Which pools lose the most to impermanent loss?',
  'Which DEX is best for LPs?',
  'Is SOL/USDC on Orca worth providing liquidity to?',
  'Best range for SOL/USDC on Raydium last 30 days',
  'Compare Orca vs Meteora SOL/USDC for a $5k position',
  'Which pools beat HODL over 90 days?',
]

const Mark = ({ cls = 'h-8 w-8' }: { cls?: string }) => (
  <div className={`${cls} flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#F1F1F2]`}><img src="/solo-mark.png" alt="" className="h-[56%] w-[56%] object-contain" /></div>
)

/** Header button that opens the panel. Sits next to the wallet button; the beam runs while Solo is thinking. */
export function AskTrigger({ onClick, busy }: { onClick: () => void; busy: boolean }) {
  return (
    <BorderBeam active rounded="rounded-full" className={busy ? 'beam-fast' : ''}>
      <button id="tour-ask" onClick={onClick} aria-label="Ask Solo" className="flex items-center gap-2 rounded-full border border-black/5 bg-white p-1 text-sm font-medium shadow-card sm:pr-4">
        <Mark cls="h-8 w-8 sm:h-9 sm:w-9" /><span className="hidden sm:inline">Ask Solo</span>
      </button>
    </BorderBeam>
  )
}

function Pending() {
  const [i, setI] = useState(0)
  useEffect(() => { const t = setInterval(() => setI((x) => Math.min(x + 1, STEPS.length - 1)), 1300); return () => clearInterval(t) }, [])
  return <div className="flex items-center gap-2.5 text-sm text-mute"><ThinkingOrb state="composing" size={20} /><span key={i} className="fade-in">{STEPS[i]}</span></div>
}

export default function AskSolo({ open, onOpenChange, onBusy, capital, onPlanner, onOptimal }: {
  open: boolean; onOpenChange: (o: boolean) => void; onBusy?: (b: boolean) => void; capital: number; onPlanner: (r: Row) => void; onOptimal: (r: Row, hz: 30 | 90) => void
}) {
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [focused, setFocused] = useState(false)
  const [more, setMore] = useState(false)
  const [ph, setPh] = useState(0)
  const busyRef = useRef(false), seq = useRef(0), scroller = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null)

  useEffect(() => { onBusy?.(busy) }, [busy]) // eslint-disable-line
  useEffect(() => { if (open) { loadUniverse().catch(() => {}); setTimeout(() => input.current?.focus(), 150) } }, [open])
  useEffect(() => { const t = setInterval(() => setPh((x) => (x + 1) % PLACEHOLDERS.length), 3200); return () => clearInterval(t) }, [])
  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' }) }, [msgs])
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && onOpenChange(false); document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k) }, [open, onOpenChange])

  // Every answer waits 3 to 6 seconds (a deliberate thinking pause) while data loads and backtests run
  const run = (userText: string | null, produce: (rows: Row[]) => Block) => {
    if (busyRef.current) return
    busyRef.current = true; setBusy(true)
    const aid = ++seq.current * 2 + 1
    setMsgs((m) => [...m, ...(userText ? [{ id: aid - 1, role: 'user' as const, text: userText }] : []), { id: aid, role: 'ai' as const, pending: true }])
    ;(async () => {
      try {
        const [rows] = await Promise.all([loadUniverse(), new Promise((r) => setTimeout(r, 3000 + Math.random() * 3000))])
        const block = produce(rows)
        setMsgs((m) => m.map((x) => (x.id === aid ? { ...x, pending: false, block } : x)))
        if (block.jump) setTimeout(() => { const r = rows.find((x) => x.pool.address === block.jump!.id); if (r) { onOptimal(r, block.jump!.hz); onOpenChange(false) } }, 1800)
      } catch (e: any) {
        setMsgs((m) => m.map((x) => (x.id === aid ? { ...x, pending: false, text: `I couldn't load the pool data (${e.message}). Try again in a moment.` } : x)))
      } finally { busyRef.current = false; setBusy(false) }
    })()
  }
  const send = (q: string) => { const t = q.trim(); if (!t || busyRef.current) return; setValue(''); run(t, (rows) => answer(t, rows, { capital })) }
  const onAction = async (a: Action) => {
    if (busyRef.current) return
    const rows = await loadUniverse().catch(() => null); if (!rows) return
    const us = a.ids.map((i) => rows.find((x) => x.pool.address === i)).filter(Boolean) as Row[]
    if (!us.length) return
    if (a.kind === 'planner') { onPlanner(us[0]); onOpenChange(false) }
    else if (a.kind === 'optimal') { onOptimal(us[0], a.hz ?? 30); onOpenChange(false) }
    else if (a.kind === 'survive') run(`Would ${short(us[0])} have survived?`, () => surviveBlock(us[0]))
    else run(`Compare ${us.map(short).join(' vs ')}`, () => compareBlock(us, 30, capital))
  }
  const empty = msgs.length === 0
  if (!open) return null

  return (
    <div role="dialog" aria-label="Ask Solo" className="fixed inset-0 z-50 flex flex-col bg-[#F6F6F6] sm:inset-auto sm:right-4 sm:top-4 sm:bottom-4 sm:w-[440px] sm:rounded-3xl sm:border sm:border-black/5 sm:shadow-[0_24px_60px_-12px_rgba(0,0,0,.25)]">
      <header className="flex items-center gap-3 px-4 pb-2 pt-4">
        <Mark cls="h-10 w-10" />
        <div className="min-w-0 flex-1"><div className="font-medium leading-tight">Ask Solo</div><div className="text-xs text-mute">Plain-English questions about the pools</div></div>
        {!empty && <button onClick={() => !busy && setMsgs([])} className="rounded-full bg-white px-3 py-1.5 text-xs shadow-card">New chat</button>}
        <button onClick={() => onOpenChange(false)} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-card"><svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 5l10 10M15 5L5 15" /></svg></button>
      </header>

      <div ref={scroller} className="flex-1 overflow-y-auto px-4 pb-4">
        {empty ? (
          <div className="flex min-h-full flex-col items-center justify-center text-center">
            <img src="/solo-mark.png" alt="" className="mb-4 h-10 w-auto" />
            <h2 className="text-xl font-medium tracking-tight">Hello! What would you like to know?</h2>
            <p className="mt-1 max-w-xs text-sm text-mute">Ask about returns, risk, dead pools or ranges. Every answer comes with the numbers behind it.</p>
            <div className="mt-6 flex max-w-sm flex-wrap justify-center gap-2">
              {(more ? SUGGESTIONS : SUGGESTIONS.slice(0, 6)).map((s) => <button key={s} onClick={() => send(s)} className="rounded-full border border-black/10 bg-white px-4 py-2.5 text-left text-sm transition hover:bg-[#F1F1F2]">{s}</button>)}
              {!more && <button onClick={() => setMore(true)} className="rounded-full px-4 py-2.5 text-sm text-mute hover:text-ink">More questions…</button>}
            </div>
          </div>
        ) : (
          <div className="space-y-4 pt-2">
            {msgs.map((m, idx) => m.role === 'user' ? (
              <div key={m.id} className="flex justify-end"><div className="max-w-[85%] rounded-3xl rounded-br-lg bg-ink px-4 py-2.5 text-sm text-white">{m.text}</div></div>
            ) : (
              <div key={m.id} className="flex items-start gap-2.5">
                <Mark />
                <BorderBeam active={!!m.pending} className="min-w-0 flex-1">
                  <div className="rounded-3xl border border-black/5 bg-white p-4 shadow-card">
                    {m.pending ? <Pending /> : m.block ? <BlockView b={m.block} onAction={onAction} onSuggest={send} showFollow={idx === msgs.length - 1 && !busy} /> : <p className="text-sm">{m.text}</p>}
                  </div>
                </BorderBeam>
              </div>
            ))}
          </div>
        )}
      </div>

      <footer className="px-4 pb-4 pt-1 [padding-bottom:max(1rem,env(safe-area-inset-bottom))]">
        <BorderBeam active={busy || focused} rounded="rounded-full">
          <form onSubmit={(e) => { e.preventDefault(); send(value) }} className="flex items-center gap-2 rounded-full border border-black/5 bg-white py-2 pl-5 pr-2 shadow-card">
            <div className="relative flex-1">
              {!value && <span key={ph} className="fade-in pointer-events-none absolute inset-y-0 left-0 flex items-center truncate text-sm text-mute">{PLACEHOLDERS[ph]}</span>}
              <input ref={input} value={value} onChange={(e) => setValue(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} disabled={busy} aria-label="Ask a question" className="relative w-full bg-transparent py-1.5 text-sm outline-none" />
            </div>
            <button type="submit" disabled={busy || !value.trim()} aria-label="Send" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-white transition disabled:bg-[#E4E4E4] disabled:text-[#A0A0A0]"><svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 16V4M5 9l5-5 5 5" /></svg></button>
          </form>
        </BorderBeam>
      </footer>
    </div>
  )
}
