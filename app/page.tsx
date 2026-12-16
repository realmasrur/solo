'use client'
import { useEffect, useMemo, useState } from 'react'
import { Analyzed, Candle, Pool } from '@/lib/types'
import { analyze } from '@/lib/backtest'
import { TOKENS } from '@/lib/tokens'
import { Card, LoadingMark, Seg } from '@/components/ui'
import Dropdown from '@/components/Dropdown'
import ProfileMenu from '@/components/ProfileMenu'
import SettingsModal, { Settings } from '@/components/SettingsModal'
import AllPools from '@/components/AllPools'
import PoolTable from '@/components/PoolTable'
import Planner from '@/components/Planner'
import DeadPools from '@/components/DeadPools'
import Risk from '@/components/Risk'
import Footer from '@/components/Footer'
import HelpModal from '@/components/HelpModal'
import { startTour } from '@/lib/tour'
import AskSolo, { AskTrigger } from '@/components/ask/AskSolo'

type Raw = { pool: Pool; candles: Candle[] }
const TABS = ['All pools', 'Pair pools', 'Planner', 'Dead pools', 'Risk'] as const
type Tab = (typeof TABS)[number]
const SYMS = Object.keys(TOKENS).map((s) => ({ value: s, label: s }))
const DEFAULTS: Settings = { capital: 10000, w: 0.15, H: 30 }
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d)

export default function Home() {
  const [tab, setTab] = useState<Tab>('All pools')
  const [base, setBase] = useState('SOL'); const [quote, setQuote] = useState('USDC')
  const [raw, setRaw] = useState<Raw[]>([]); const [extra, setExtra] = useState<Raw[]>([])
  const [mock, setMock] = useState(false); const [loading, setLoading] = useState(false); const [err, setErr] = useState('')
  const [sel, setSel] = useState<string>(); const [busy, setBusy] = useState<string | null>(null)
  const [allPools, setAllPools] = useState<Pool[] | null>(null); const [allLoading, setAllLoading] = useState(false)
  const [settings, setSettings] = useState<Settings>(DEFAULTS); const [showSettings, setShowSettings] = useState(false); const [showHelp, setShowHelp] = useState(false); const [askOpen, setAskOpen] = useState(false); const [askBusy, setAskBusy] = useState(false); const [jump, setJump] = useState<{ addr: string; hz: 30 | 90; n: number }>()
  const { capital, w, H } = settings

  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem('lp-settings') || 'null'); if (s) setSettings({ capital: num(s.capital, DEFAULTS.capital), w: num(s.w, DEFAULTS.w), H: num(s.H, DEFAULTS.H) }) } catch {}
  }, [])
  const runTour = () => { setShowHelp(false); setTab('All pools'); setTimeout(() => { window.scrollTo({ top: 0 }); startTour() }, 350) }
  const update = (s: Settings) => { setSettings(s); try { localStorage.setItem('lp-settings', JSON.stringify(s)) } catch {} }

  // Pair pools
  useEffect(() => {
    let off = false
    ;(async () => {
      setLoading(true); setErr('')
      try {
        const pr = await (await fetch(`/api/pools?mint=${TOKENS[base]}&base=${base}&quote=${quote}`)).json()
        if (pr.error) throw new Error(pr.error)
        setMock(!!pr.mock)
        const out: Raw[] = await Promise.all((pr.pools as Pool[]).map(async (pool) => ({ pool, candles: (await (await fetch(`/api/ohlcv?pool=${pool.address}`)).json()).candles ?? [] })))
        if (!off) setRaw(out)
      } catch (e: any) { if (!off) setErr(e.message) } finally { if (!off) setLoading(false) }
    })()
    return () => { off = true }
  }, [base, quote])

  // All pools (lazy, first time the tab is opened)
  useEffect(() => {
    if (tab !== 'All pools' || allPools) return
    setAllLoading(true)
    fetch('/api/allpools').then((r) => r.json()).then((j) => { if (j.error) throw new Error(j.error); setMock(!!j.mock); setAllPools(j.pools) })
      .catch((e) => setErr(e.message)).finally(() => setAllLoading(false))
  }, [tab, allPools])

  const all = useMemo(() => {
    const m = new Map<string, Raw>(); [...raw, ...extra].forEach((r) => m.set(r.pool.address, r))
    return [...m.values()].map((r) => ({ ...r, stats: analyze(r.pool, r.candles, w, H) }) as Analyzed)
  }, [raw, extra, w, H])
  const pairAddr = new Set(raw.map((r) => r.pool.address))
  const pairRows = all.filter((r) => pairAddr.has(r.pool.address)).sort((a, b) => b.stats.avgNet - a.stats.avgNet)
  const picked = all.find((r) => r.pool.address === sel) ?? pairRows.find((r) => r.stats.status === 'active') ?? all[0]

  const openInPlanner = (pool: Pool, candles: Candle[], hz?: 30 | 90) => {
    setExtra((e) => (e.some((r) => r.pool.address === pool.address) ? e : [...e, { pool, candles }]))
    setSel(pool.address); setTab('Planner'); if (hz) setJump({ addr: pool.address, hz, n: Date.now() })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const analyzePool = async (pool: Pool) => {
    setBusy(pool.address); setErr('')
    try {
      const j = await (await fetch(`/api/ohlcv?pool=${pool.address}`)).json()
      if (j.error) throw new Error(j.error)
      setExtra((e) => [...e, { pool, candles: j.candles ?? [] }]); setSel(pool.address); setTab('Planner')
    } catch (e: any) { setErr(e.message) } finally { setBusy(null) }
  }
  const pairTab = tab === 'Pair pools' || tab === 'Planner' || tab === 'Dead pools'
  const empty = (t: string) => <Card className="p-10 text-center text-sm text-mute">{t}</Card>

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 pb-10 pt-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div id="tour-brand" className="min-w-0"><img src="/solo-mark.png" alt="Solo" className="h-9 w-auto sm:hidden" /><img src="/solo-logo.png" alt="Solo" className="hidden h-9 w-auto sm:block" /><p className="mt-1.5 hidden text-sm text-mute sm:block">Which Solana pools are worth your liquidity, including the ones that died.</p></div>
        <ProfileMenu onSettings={() => setShowSettings(true)} onHelp={() => setShowHelp(true)} onTour={runTour} leading={<AskTrigger onClick={() => setAskOpen(true)} busy={askBusy} />} />
      </header>
      {mock && <Card className="bg-accent-soft p-4 text-sm text-accent">Demo data. Add COINGECKO_API_KEY to .env.local to load real Solana pools.</Card>}
      {err && <Card className="bg-down-soft p-4 text-sm text-down">{err}</Card>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div id="tour-tabs" className="no-scrollbar max-w-full overflow-x-auto"><Seg value={tab} options={[...TABS]} onChange={setTab} /></div>
        {pairTab && <div className="flex w-full items-center gap-2 sm:w-auto"><Dropdown className="flex-1 sm:flex-none" value={base} options={SYMS} onChange={setBase} prefix="Base" /><Dropdown className="flex-1 sm:flex-none" value={quote} options={SYMS} onChange={setQuote} prefix="Quote" align="right" /></div>}
      </div>
      {tab === 'All pools' && <AllPools pools={allPools ?? []} loading={allLoading} busy={busy} onAnalyze={analyzePool} />}
      {tab === 'Risk' && <Risk rows={all} />}
      {pairTab && (loading ? <Card><LoadingMark>Loading pools and price history…</LoadingMark></Card> : tab === 'Planner' ? (
        picked ? <Planner a={picked} capital={capital} setCapital={(n) => update({ ...settings, capital: n })} w={w} setW={(n) => update({ ...settings, w: n })} H={H} setH={(n) => update({ ...settings, H: n })} autoRun={jump && jump.addr === picked.pool.address ? { hz: jump.hz, n: jump.n } : undefined} /> : empty('Pick a pool from All pools or Pair pools first.')
      ) : pairRows.length === 0 ? empty('No pools found for this pair.') : tab === 'Pair pools' ? (
        <PoolTable rows={pairRows} selected={picked?.pool.address} onSelect={(a) => { setSel(a); setTab('Planner') }} w={w} H={H} />
      ) : <DeadPools rows={pairRows} H={H} />)}
      <Footer onHelp={() => setShowHelp(true)} onTour={runTour} />
      <AskSolo open={askOpen} onOpenChange={setAskOpen} onBusy={setAskBusy} capital={capital} onPlanner={(r) => openInPlanner(r.pool, r.candles)} onOptimal={(r, hz) => openInPlanner(r.pool, r.candles, hz)} />
      {showSettings && <SettingsModal s={settings} onChange={update} onClose={() => setShowSettings(false)} />}
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} onTour={runTour} />}
    </main>
  )
}
