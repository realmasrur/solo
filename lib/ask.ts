// Ask Solo engine: plain-English question -> intent + parameters -> answer block computed from the backtests.
// Deterministic and rule-based (no LLM): every number in an answer comes from the loaded data.
import { TOKENS } from './tokens'
import { Row, dexLabel } from './askData'
import { postMortem, wLabel } from './optimizer'

export type Tone = 'up' | 'down' | 'mute' | 'accent'
export type PoolRef = { name: string; base?: string; quote?: string }
export type Cell = { t: string; tone?: Tone; sub?: string; pool?: PoolRef }
export type Action = { label: string; kind: 'planner' | 'survive' | 'compare' | 'optimal'; ids: string[]; hz?: 30 | 90 }
export type Chart =
  | { kind: 'bars'; items: { label: string; value: number }[]; note: string }
  | { kind: 'decay'; series: { name: string; pts: number[] }[]; note: string }
  | { kind: 'timeline'; pts: number[]; marker?: number; note: string }
export type Block = {
  text: string
  metrics?: { label: string; value: Cell }[]
  table?: { cols: string[]; rows: Cell[][]; ids: string[] }
  list?: { pool?: PoolRef; rank: number; title: string; sub: string; badge: Cell; reason: string; id: string }[]
  cards?: { pool?: PoolRef; id: string; title: string; sub: string; winner?: boolean; stats: { label: string; value: Cell }[] }[]
  chart?: Chart
  actions: Action[]
  jump?: { id: string; hz: 30 | 90 }
  suggest?: string[]
  followups?: string[]
}

const fu = (n: number) => { const a = Math.abs(n); return `$${a >= 1e9 ? (a / 1e9).toFixed(1) + 'B' : a >= 1e6 ? (a / 1e6).toFixed(1) + 'M' : a >= 1e3 ? (a / 1e3).toFixed(1) + 'K' : a.toFixed(0)}` }
const fd = (n: number) => `${n < 0 ? '−' : '+'}${fu(n)}`
const fp = (n: number, d = 1, sign = false) => `${n < 0 ? '−' : sign && n > 0 ? '+' : ''}${Math.abs(n * 100).toFixed(d)}%`
const tn = (n: number): Tone => (n >= 0 ? 'up' : 'down')
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
const feeTxt = (f: number) => `${(f * 100).toFixed(2).replace(/\.?0+$/, '')}%`
export const short = (r: Row) => `${r.pair} · ${dexLabel(r.pool.dex)}`
const sub = (r: Row) => `${dexLabel(r.pool.dex)} · ${feeTxt(r.pool.fee)}`
const id = (r: Row) => r.pool.address
const poolRef = (r: Row): PoolRef => ({ name: r.pool.name, base: r.pool.base, quote: r.pool.quote })
const pairCell = (r: Row): Cell => ({ t: r.pair, sub: sub(r), pool: poolRef(r) })
const level = (x: number) => (x < 35 ? 'Low' : x < 60 ? 'Medium' : 'High')
const levelTone = (x: number): Tone => (x < 35 ? 'up' : x < 60 ? 'accent' : 'down')
const dexKey = (r: Row) => ['raydium', 'orca', 'meteora'].find((d) => r.pool.dex.includes(d)) ?? r.pool.dex
const hasPair = (r: Row, pair: string) => { const [a, b] = pair.split('/'), [x, y] = r.pair.split('/'); return (a === x && b === y) || (a === y && b === x) }
const hasTok = (r: Row, t: string) => r.pair.split('/').includes(t)
const act = {
  planner: (r: Row, label = 'Open in Planner'): Action => ({ label, kind: 'planner', ids: [id(r)] }),
  survive: (r: Row): Action => ({ label: 'Run "Would this have survived?"', kind: 'survive', ids: [id(r)] }),
  compare: (rs: Row[]): Action => ({ label: 'Compare these', kind: 'compare', ids: rs.slice(0, 3).map(id) }),
}

type Intent = 'hodl' | 'safest' | 'lowrisk_fee' | 'topfee' | 'died' | 'range' | 'compare' | 'topvol' | 'il' | 'dexrank' | 'verdict' | 'unknown'
function parse(q: string) {
  const s = q.toLowerCase()
  const hz: 30 | 90 = /\b90\b|3 months|three months|quarter/.test(s) ? 90 : 30
  const dexes: string[] = ['raydium', 'orca', 'meteora'].filter((d) => s.includes(d)).sort((a, b) => s.indexOf(a) - s.indexOf(b))
  const pm = q.match(/\b([A-Za-z]{2,8})\s*\/\s*([A-Za-z]{2,8})\b/)
  const pair = pm ? `${pm[1]}/${pm[2]}`.toUpperCase() : null
  const token = Object.keys(TOKENS).find((t) => new RegExp(`\\b${t}\\b`, 'i').test(q))?.toUpperCase() ?? null
  const im = s.match(/(?:less than|under|below|<)\s*(\d+(?:\.\d+)?)\s*%/)
  const ilMax = im && /\bil\b|impermanent/.test(s) ? parseFloat(im[1]) : null
  const cm = q.match(/\$\s*([\d.,]+)\s*([kKmM])?/)
  const capital = cm ? parseFloat(cm[1].replace(/,/g, '')) * (/k/i.test(cm[2] ?? '') ? 1e3 : /m/i.test(cm[2] ?? '') ? 1e6 : 1) : null
  let intent: Intent = 'unknown'
  if (/which dex|best dex|dexes? (is|are|has|have)|dex (ranking|leaderboard)|rank.*dex/.test(s)) intent = 'dexrank'
  else if (/\bcompare\b|\bvs\.?\b|\bversus\b/.test(s) && (dexes.length >= 2 || /compare/.test(s))) intent = 'compare'
  else if (/best (price )?range|optimal range|ideal range|best setup|best width/.test(s)) intent = 'range'
  else if (/\bdied\b|\bdead\b|\bdying\b|collaps|abandon|volume decay|lost (their )?volume|decay/.test(s)) intent = 'died'
  else if (/hodl|outperform|beat(s|ing)? (holding|the market)/.test(s)) intent = 'hodl'
  else if (/worth|should i|good idea|still good/.test(s) && (pair || dexes.length)) intent = 'verdict'
  else if (/safe|low[- ]risk|lowest risk|least risky/.test(s)) intent = /fee|apr|yield|pay/.test(s) ? 'lowrisk_fee' : 'safest'
  else if (/(most|highest|biggest|top) (trading )?volume|busiest|most active/.test(s)) intent = 'topvol'
  else if (/impermanent loss|lose the most|loses the most|worst il|highest il|biggest il/.test(s)) intent = 'il'
  else if (/high[- ]fee|highest fee|best fee|fee apr|yield|pays? the most/.test(s)) intent = 'topfee'
  return { intent, hz, dexes, pair, token, ilMax, capital }
}
type P = ReturnType<typeof parse>

export function answer(q: string, rows: Row[], ctx: { capital: number }): Block {
  if (!rows.length) return { text: 'I could not load any pool data yet. Try again in a moment.', actions: [] }
  const p = parse(q)
  const F = (b: Block, ...f: string[]): Block => ({ ...b, followups: b.followups ?? f })
  switch (p.intent) {
    case 'hodl': return F(hodl(rows, p), 'Which pools beat HODL over 90 days?', 'Safest high volume SOL pairs right now', 'Which pools lose the most to impermanent loss?')
    case 'safest': return F(ranked(rows, p, 'risk'), 'Show me low-risk high-fee pools', 'Which pools beat HODL last month?', 'Best range for SOL/USDC on Orca last 90 days')
    case 'lowrisk_fee': return F(ranked(rows, p, 'fee', 50), 'Safest high volume SOL pairs right now', 'Which pools have the most volume today?', 'Which DEX is best for LPs?')
    case 'topfee': return F(ranked(rows, p, 'fee'), 'Show me low-risk high-fee pools', 'Which pools have the most volume today?', 'Which DEX is best for LPs?')
    case 'died': return F(died(rows), 'Which pools beat HODL last month?', 'Safest high volume SOL pairs right now', 'Which pools lose the most to impermanent loss?')
    case 'range': return bestRange(rows, p)
    case 'compare': return F(compareDex(rows, p, p.capital ?? ctx.capital), 'Which DEX is best for LPs?', 'Is SOL/USDC on Orca worth providing liquidity to?', 'Compare Orca vs Meteora SOL/USDC for a $5k position')
    case 'topvol': return F(topVol(rows, p), 'Show me low-risk high-fee pools', 'Which pools lose the most to impermanent loss?', 'Which DEX is best for LPs?')
    case 'il': return F(ilRank(rows, p), 'Which pools beat HODL last month?', 'Show pools that beat HODL over 30 days with less than 10% IL', 'Safest high volume SOL pairs right now')
    case 'dexrank': return F(dexRank(rows, p), 'Compare Raydium vs Orca SOL/USDC for a $10k position', 'Which pools have the most volume today?', 'Which pools beat HODL last month?')
    case 'verdict': return verdict(rows, p)
    default: return {
      text: 'I answer questions about returns vs HODL, risk, dead pools, best ranges and DEX comparisons. Try one of these:', actions: [],
      suggest: ['Which pools beat HODL last month?', 'Safest high volume SOL pairs right now', 'Which pools died after good early volume?', 'Best range for SOL/USDC on Orca last 90 days', 'Compare Raydium vs Orca SOL/USDC for a $10k position'],
    }
  }
}

function hodl(rows: Row[], p: P): Block {
  const H = p.hz
  const rs = rows.filter((r) => r.stats.status !== 'dead' && r.latest[H] && (!p.token || hasTok(r, p.token))).map((r) => ({ r, l: r.latest[H]! }))
  const crit = `over the last ${H} days${p.ilMax != null ? ` with under ${p.ilMax}% IL` : ''}`
  const ok = rs.filter((x) => x.l.net > 0 && (p.ilMax == null || Math.abs(x.l.il) < p.ilMax / 100)).sort((a, b) => b.l.net - a.l.net)
  if (!ok.length) {
    const near = [...rs].sort((a, b) => b.l.net - a.l.net)[0]
    return { text: near ? `None of the ${rs.length} pools beat HODL ${crit}. The closest was ${short(near.r)} at ${fp(near.l.net, 1, true)} with its best range (${wLabel(near.l.w)}).` : `No pool has ${H} days of history to test.`, actions: near ? [act.planner(near.r)] : [] }
  }
  const top = ok[0]
  return {
    text: `${ok.length} of ${rs.length} pools beat HODL ${crit}. ${short(top.r)} was best: ${wLabel(top.l.w)} would have made ${fp(top.l.net, 1, true)} vs HODL.`,
    table: {
      cols: ['Pool', 'Range', 'Net vs HODL', 'Fees', 'IL', 'In range'], ids: ok.slice(0, 8).map((x) => id(x.r)),
      rows: ok.slice(0, 8).map(({ r, l }) => [pairCell(r), { t: wLabel(l.w) }, { t: fp(l.net, 1, true), tone: 'up' }, { t: fp(l.fees, 1, true), tone: 'up' }, { t: fp(l.il), tone: 'down' }, { t: `${l.days.toFixed(0)}/${H}d` }]),
    },
    chart: { kind: 'bars', items: ok.slice(0, 6).map((x) => ({ label: short(x.r), value: x.l.net * 100 })), note: `Net return vs HODL, last ${H} days, best range per pool` },
    actions: [act.planner(top.r), act.survive(top.r), ...(ok.length > 1 ? [act.compare(ok.map((x) => x.r))] : [])],
  }
}

function reason(r: Row) {
  const w = r.opt[30]?.results.find((x) => x.w === 0.15)?.worst
  const bits = [`${fu(r.pool.tvl)} of liquidity`, `${Math.round(r.stats.consistency * 100)}% volume steadiness`]
  if (w != null) bits.push(`a worst 30-day window of ${fp(w)} vs HODL`)
  if (r.stats.feeApr > 0) bits.push(`${fp(r.stats.feeApr, 0)} fee APR`)
  return `${bits.slice(0, 3).join(', ')}.`.replace(/^./, (c) => c.toUpperCase())
}

function ranked(rows: Row[], p: P, by: 'risk' | 'fee', maxRisk?: number): Block {
  let pool = rows.filter((r) => r.stats.status === 'active' && (!p.token || hasTok(r, p.token)))
  const vols = pool.map((r) => r.pool.vol24).sort((a, b) => a - b), med = vols.length >= 4 ? vols[Math.floor(vols.length / 2)] : 0
  if (by === 'risk') pool = pool.filter((r) => r.pool.vol24 >= med)
  if (maxRisk != null) pool = pool.filter((r) => r.risk <= maxRisk)
  pool = pool.sort((a, b) => (by === 'risk' ? a.risk - b.risk || b.pool.vol24 - a.pool.vol24 : b.stats.feeApr - a.stats.feeApr))
  const top = pool.slice(0, 5)
  if (!top.length) return { text: 'No active pools pass those filters right now. Loosen the risk limit or remove the token filter.', actions: [] }
  const t = top[0], tok = p.token ? `${p.token} ` : ''
  return {
    text: by === 'risk'
      ? `${short(t)} is the safest high-volume ${tok}pool right now: risk ${t.risk}/100 with ${fu(t.pool.vol24)} traded in 24h. I'd start there.`
      : `${short(t)} pays ${fp(t.stats.feeApr, 0)} fee APR at a risk score of ${t.risk}/100${maxRisk != null ? ', the best payout among the low-risk pools' : ''}.`,
    list: top.map((r, i) => ({ pool: poolRef(r), rank: i + 1, title: short(r), sub: `${fu(r.pool.vol24)} 24h · ${fu(r.pool.tvl)} TVL · ${fp(r.stats.feeApr, 0)} APR`, badge: { t: `Risk ${r.risk} · ${level(r.risk)}`, tone: levelTone(r.risk) }, reason: reason(r), id: id(r) })),
    actions: [act.planner(t), act.survive(t), ...(top.length > 1 ? [act.compare(top)] : [])],
  }
}

type Decay = { peak: number; nowAvg: number; days: number; stopped: boolean; pts: number[] }
function decayOf(r: Row): Decay | null {
  const c = r.candles, v = c.map((x) => x.v), n = v.length
  const ma3 = v.map((_, i) => mean(v.slice(Math.max(0, i - 2), i + 1))), ma7 = v.map((_, i) => mean(v.slice(Math.max(0, i - 6), i + 1)))
  let pk = 0; ma7.forEach((x, i) => { if (i >= 2 && x > ma7[pk]) pk = i })
  const peak = ma7[pk]
  if (peak < 20000 || pk > n * 0.8) return null
  const nowAvg = mean(c.filter((x) => x.t >= Date.now() / 1000 - 7 * 86400).map((x) => x.v))
  if (nowAvg > 0.15 * peak) return null
  let k = -1; for (let i = pk + 1; i < n; i++) if (ma3[i] < 0.15 * peak) { k = i; break }
  const stopped = k < 0
  const days = stopped ? n - 1 - pk : k - pk
  const pts = Array.from({ length: 46 }, (_, i) => (pk + i < n ? Math.round((ma3[pk + i] / peak) * 1000) / 10 : 0))
  return { peak, nowAvg, days: Math.max(1, days), stopped, pts }
}

function died(rows: Row[]): Block {
  const rs = rows.map((r) => ({ r, d: decayOf(r) })).filter((x): x is { r: Row; d: Decay } => !!x.d).sort((a, b) => a.d.days - b.d.days)
  if (!rs.length) return { text: `None of the ${rows.length} sampled pools collapsed after a strong early run. Dead pools often drop out of the lists I can see, so this is a floor, not a guarantee.`, actions: [] }
  const f = rs[0]
  return {
    text: `${rs.length} of ${rows.length} pools lost 85%+ of their volume after a strong run. ${short(f.r)} was fastest: ${fu(f.d.peak)}/day at its peak, ${f.d.stopped ? 'then trading stopped' : 'under 15% of that'} ${f.d.days} days later.`,
    table: {
      cols: ['Pool', 'Peak vol/day', 'Now', 'Decay speed', 'Status'], ids: rs.slice(0, 8).map((x) => id(x.r)),
      rows: rs.slice(0, 8).map(({ r, d }) => [pairCell(r), { t: fu(d.peak) }, { t: fu(d.nowAvg), tone: 'down' }, { t: `${d.days} days`, sub: d.stopped ? 'then stopped' : 'to lose 85%' }, { t: r.stats.status, tone: r.stats.status === 'dead' ? 'down' : 'accent' }]),
    },
    chart: { kind: 'decay', series: rs.slice(0, 4).map((x) => ({ name: short(x.r), pts: x.d.pts })), note: 'Volume as % of each pool\'s peak, by days since the peak. Dashed line = 15%.' },
    actions: [act.survive(f.r), act.planner(f.r)],
  }
}

function bestRange(rows: Row[], p: P): Block {
  const H = p.hz
  let pool = rows.filter((r) => (!p.pair || hasPair(r, p.pair)) && (!p.dexes.length || p.dexes.includes(dexKey(r))) && (!p.token || hasTok(r, p.token)) && r.stats.status !== 'dead')
  pool = pool.sort((a, b) => b.pool.tvl - a.pool.tvl)
  const r = pool[0]
  if (!r) return { text: `I couldn't find ${p.pair ?? 'that pool'}${p.dexes.length ? ` on ${dexLabel(p.dexes[0])}` : ''} in the sampled pools. Pairs I have: ${[...new Set(rows.map((x) => x.pair))].slice(0, 8).join(', ')}.`, actions: [] }
  const o = r.opt[H]
  if (!o) return { text: `${short(r)} has less than ${H} days of history, so I can't run a ${H}-day backtest. Try 30 days.`, actions: [act.planner(r)] }
  const b = o.best, five = o.results.find((x) => x.w === 0.05)
  return {
    text: `For ${short(r)}, the best range over ${H} days is ${wLabel(b.w)}: ${fp(b.net, 1, true)} vs HODL with ${b.days.toFixed(0)}/${H} days in range.${five && b.w !== 0.05 ? ` ±5% would have returned ${fp(five.net, 1, true)}.` : ''} Opening the full result…`,
    metrics: [{ label: 'Net return vs HODL', value: { t: fp(b.net, 1, true), tone: tn(b.net) } }, { label: 'Days in range', value: { t: `${b.days.toFixed(0)}/${H}` } }, { label: 'Fee APR (in-range)', value: { t: fp(b.aprInRange, 0) } }, { label: 'IL drag', value: { t: fp(b.il), tone: 'down' } }],
    chart: { kind: 'bars', items: o.results.map((x) => ({ label: wLabel(x.w), value: x.net * 100 })), note: `Net return vs HODL by range width, ${H}-day windows` },
    actions: [{ label: 'Open Optimal Range', kind: 'optimal', ids: [id(r)], hz: H }, act.planner(r), act.survive(r)],
    followups: [`Is ${r.pair} on ${dexLabel(r.pool.dex)} worth providing liquidity to?`, `Compare Raydium vs Orca ${r.pair} for a $10k position`, `Which pools beat HODL over ${H} days?`],
    jump: { id: id(r), hz: H },
  }
}

export function compareBlock(us: Row[], H: 30 | 90, cap: number): Block {
  const items = us.map((r) => ({ r, l: r.latest[H] })).filter((x): x is { r: Row; l: NonNullable<Row['latest'][30]> } => !!x.l)
  if (items.length < 2) return { text: `Not enough history to compare these over ${H} days.`, actions: [] }
  const sorted = [...items].sort((a, b) => b.l.net - a.l.net), w = sorted[0], o = sorted[1]
  const dDays = ((w.l.days - o.l.days) / H) * 100, dFees = (w.l.fees - o.l.fees) * cap
  const why = Math.abs(dDays) >= 5 ? `It stayed in range ${Math.abs(Math.round(dDays))} points ${dDays > 0 ? 'more' : 'less'} of the time.` : `It earned ${fu(Math.abs(dFees))} ${dFees >= 0 ? 'more' : 'less'} in fees.`
  return {
    text: `${short(w.r)} would have made ${fd(w.l.net * cap)} on a ${fu(cap)} position over the last ${H} days, vs ${fd(o.l.net * cap)} on ${short(o.r)}. ${why}`,
    cards: items.map(({ r, l }) => ({
      pool: poolRef(r), id: id(r), title: dexLabel(r.pool.dex), sub: `${r.pair} · ${feeTxt(r.pool.fee)} · ${fu(r.pool.tvl)} TVL`, winner: r === w.r,
      stats: [{ label: 'Net P&L', value: { t: fd(l.net * cap), tone: tn(l.net) } }, { label: 'In range', value: { t: `${Math.round((l.days / H) * 100)}%` } }, { label: 'Fees', value: { t: fd(l.fees * cap), tone: 'up' } }, { label: 'IL', value: { t: fd(l.il * cap), tone: 'down' } }, { label: 'Best range', value: { t: wLabel(l.w) } }],
    })),
    actions: [...items.map(({ r }) => act.planner(r, `Open ${dexLabel(r.pool.dex)} in Planner`)), act.survive(w.r)],
    followups: ['Which DEX is best for LPs?', 'Is SOL/USDC on Orca worth providing liquidity to?', 'Which pools beat HODL last month?'],
  }
}

function compareDex(rows: Row[], p: P, cap: number): Block {
  const pair = p.pair ?? 'SOL/USDC'
  const byDex = new Map<string, Row>()
  rows.filter((r) => hasPair(r, pair) && r.stats.status !== 'dead').sort((a, b) => b.pool.tvl - a.pool.tvl).forEach((r) => { if (!byDex.has(dexKey(r))) byDex.set(dexKey(r), r) })
  const chosen = (p.dexes.length >= 2 ? p.dexes.map((d) => byDex.get(d)) : [...byDex.values()].slice(0, 3)).filter(Boolean) as Row[]
  if (chosen.length < 2) return { text: `I only found ${byDex.size} active ${pair} pool${byDex.size === 1 ? '' : 's'} (${[...byDex.keys()].map(dexLabel).join(', ') || 'none'}), so there is nothing to compare yet.`, actions: [] }
  return compareBlock(chosen, p.hz, cap)
}

export function surviveBlock(r: Row): Block {
  const pm = postMortem(r.pool, r.candles, 30)
  if (!pm) return { text: `${short(r)} doesn't have enough history for a post-mortem.`, actions: [act.planner(r)] }
  const mx = Math.max(...pm.volumes, 1)
  return {
    text: pm.message,
    metrics: [
      { label: 'Best range', value: { t: pm.best.label } }, { label: 'Net vs HODL', value: { t: fp(pm.best.net, 1, true), tone: tn(pm.best.net) } },
      pm.feeShareBefore != null ? { label: 'Fees before collapse', value: { t: fp(pm.feeShareBefore, 0) } } : { label: 'Days in range', value: { t: `${pm.best.days.toFixed(0)}/${pm.H}` } },
      { label: 'Status', value: { t: r.stats.status, tone: r.stats.status === 'active' ? 'up' : r.stats.status === 'dying' ? 'accent' : 'down' } },
    ],
    chart: { kind: 'timeline', pts: pm.volumes.map((x) => x / mx), marker: pm.collapseDay ? pm.collapseDay - 1 : undefined, note: `Daily volume for the ${pm.H} days after ${short(r)} peaked${pm.collapseDay ? '. Dashed line = when volume died' : ''}` },
    actions: [act.planner(r)],
    followups: ['Which pools died after good early volume?', 'Best range for SOL/USDC on Orca last 90 days', 'Safest high volume SOL pairs right now'],
  }
}

function topVol(rows: Row[], p: P): Block {
  const rs = rows.filter((r) => r.stats.status !== 'dead' && (!p.token || hasTok(r, p.token)) && (!p.dexes.length || p.dexes.includes(dexKey(r)))).sort((a, b) => b.pool.vol24 - a.pool.vol24)
  if (!rs.length) return { text: 'No active pools match that filter.', actions: [] }
  const t = rs[0], total = rows.filter((r) => r.stats.status !== 'dead').reduce((s, r) => s + r.pool.vol24, 0)
  return {
    text: `${short(t)} leads with ${fu(t.pool.vol24)} traded in 24h, ${fp(t.pool.vol24 / Math.max(total, 1), 0)} of all volume in the sample. It turns over ${(t.pool.vol24 / Math.max(t.pool.tvl, 1)).toFixed(1)}x its liquidity a day.`,
    table: {
      cols: ['Pool', 'Volume 24h', 'TVL', 'Turnover', 'Fee APR'], ids: rs.slice(0, 8).map(id),
      rows: rs.slice(0, 8).map((r) => [pairCell(r), { t: fu(r.pool.vol24) }, { t: fu(r.pool.tvl) }, { t: `${(r.pool.vol24 / Math.max(r.pool.tvl, 1)).toFixed(1)}x` }, { t: fp(r.stats.feeApr, 0), tone: 'up' }]),
    },
    actions: [act.planner(t), act.survive(t), ...(rs.length > 1 ? [act.compare(rs)] : [])],
  }
}

function ilRank(rows: Row[], p: P): Block {
  const H = p.hz
  const rs = rows.filter((r) => r.stats.status !== 'dead' && r.latest[H]).map((r) => ({ r, l: r.latest[H]! })).sort((a, b) => a.l.il - b.l.il)
  if (!rs.length) return { text: `No pool has ${H} days of history to test.`, actions: [] }
  const t = rs[0]
  return {
    text: `${short(t.r)} lost the most to impermanent loss: ${fp(t.l.il)} over ${H} days at ${wLabel(t.l.w)}, against ${fp(t.l.fees, 1, true)} earned in fees. ${t.l.fees > Math.abs(t.l.il) ? 'Fees still covered it.' : 'Fees did not cover it.'}`,
    table: {
      cols: ['Pool', 'Range', 'IL', 'Fees', 'Net vs HODL'], ids: rs.slice(0, 8).map((x) => id(x.r)),
      rows: rs.slice(0, 8).map(({ r, l }) => [pairCell(r), { t: wLabel(l.w) }, { t: fp(l.il), tone: 'down' }, { t: fp(l.fees, 1, true), tone: 'up' }, { t: fp(l.net, 1, true), tone: tn(l.net) }]),
    },
    chart: { kind: 'bars', items: rs.slice(0, 6).map((x) => ({ label: short(x.r), value: x.l.il * 100 })), note: `Impermanent loss vs HODL, last ${H} days, best range per pool` },
    actions: [act.planner(t.r), act.survive(t.r)],
  }
}

function dexRank(rows: Row[], p: P): Block {
  const H = p.hz, by = new Map<string, { r: Row; l: NonNullable<Row['latest'][30]> }[]>()
  rows.filter((r) => r.stats.status !== 'dead' && r.latest[H]).forEach((r) => by.set(dexKey(r), [...(by.get(dexKey(r)) ?? []), { r, l: r.latest[H]! }]))
  const ds = [...by.entries()].map(([d, xs]) => ({ d, xs, net: mean(xs.map((x) => x.l.net)), fees: mean(xs.map((x) => x.l.fees)), days: mean(xs.map((x) => x.l.days)) / H, top: [...xs].sort((a, b) => b.r.pool.tvl - a.r.pool.tvl)[0].r })).sort((a, b) => b.net - a.net)
  if (!ds.length) return { text: `No pool has ${H} days of history to test.`, actions: [] }
  const b = ds[0], w = ds[ds.length - 1]
  return {
    text: ds.length === 1 ? `Only ${dexLabel(b.d)} has enough history in the sample: ${fp(b.net, 1, true)} average net vs HODL over ${H} days.` : `${dexLabel(b.d)} was the best venue for LPs over the last ${H} days: ${fp(b.net, 1, true)} average net vs HODL across ${b.xs.length} pools, against ${fp(w.net, 1, true)} on ${dexLabel(w.d)}.`,
    table: { cols: ['DEX', 'Pools', 'Avg net', 'Avg fees', 'In range'], ids: ds.map((x) => id(x.top)), rows: ds.map((x) => [{ t: dexLabel(x.d) }, { t: String(x.xs.length) }, { t: fp(x.net, 1, true), tone: tn(x.net) }, { t: fp(x.fees, 1, true), tone: 'up' }, { t: `${Math.round(x.days * 100)}%` }]) },
    chart: { kind: 'bars', items: ds.map((x) => ({ label: dexLabel(x.d), value: x.net * 100 })), note: `Average net return vs HODL per DEX, last ${H} days, best range per pool` },
    actions: [act.planner(b.top, `Open top ${dexLabel(b.d)} pool`), ...(ds.length > 1 ? [act.compare(ds.slice(0, 2).map((x) => x.top))] : [])],
  }
}

function verdict(rows: Row[], p: P): Block {
  const H = p.hz
  const r = rows.filter((x) => (!p.pair || hasPair(x, p.pair)) && (!p.dexes.length || p.dexes.includes(dexKey(x))) && (!p.token || hasTok(x, p.token))).sort((a, b) => b.pool.tvl - a.pool.tvl)[0]
  if (!r) return { text: `I couldn't find ${p.pair ?? 'that pool'}${p.dexes.length ? ` on ${dexLabel(p.dexes[0])}` : ''} in the sampled pools.`, actions: [] }
  const l = r.latest[H]
  if (!l) return { text: `${short(r)} has less than ${H} days of history, so I can't judge it yet.`, actions: [act.planner(r)] }
  const v = r.stats.status === 'dead' ? 'No' : l.net > 0 && r.risk < 50 ? 'Yes, with caveats' : l.net > 0 ? 'Maybe' : 'Not right now'
  return {
    text: `${v}: ${short(r)} would have made ${fp(l.net, 1, true)} vs HODL over the last ${H} days at ${wLabel(l.w)}, with a risk score of ${r.risk}/100 and ${r.stats.confidence.level} confidence${r.stats.status !== 'active' ? `. The pool is ${r.stats.status}` : ''}.`,
    metrics: [{ label: 'Net return vs HODL', value: { t: fp(l.net, 1, true), tone: tn(l.net) } }, { label: 'Risk score', value: { t: `${r.risk} · ${level(r.risk)}`, tone: levelTone(r.risk) } }, { label: 'Fee APR (in-range)', value: { t: fp(l.aprIn, 0) } }, { label: 'Days in range', value: { t: `${l.days.toFixed(0)}/${H}` } }],
    actions: [{ label: 'Open Optimal Range', kind: 'optimal', ids: [id(r)], hz: H }, act.planner(r), act.survive(r)],
    followups: [`Best range for ${r.pair} on ${dexLabel(r.pool.dex)} last 90 days`, `Compare Raydium vs Orca ${r.pair} for a $10k position`, 'Which DEX is best for LPs?'],
  }
}
