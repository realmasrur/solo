'use client'
import { useEffect, useState } from 'react'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { useWalletModal } from '@solana/wallet-adapter-react-ui'
import { PublicKey } from '@solana/web3.js'
import { Analyzed, Position } from '@/lib/types'
import { Card, Num, Pill, pct, usd } from './ui'
import Dropdown from './Dropdown'

const TOKEN_PROGRAM = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA')
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)

export default function Risk({ rows }: { rows: Analyzed[] }) {
  const { connection } = useConnection(); const { publicKey } = useWallet(); const { setVisible } = useWalletModal()
  const [bal, setBal] = useState<{ sol: number; tokens: number; nfts: number } | null>(null)
  const [pos, setPos] = useState<Position[]>([])
  const [draft, setDraft] = useState({ capital: 1000, lo: 0, hi: 0 })
  const [poolId, setPoolId] = useState(rows[0]?.pool.address ?? '')

  useEffect(() => { try { setPos(JSON.parse(localStorage.getItem('lp-positions') || '[]')) } catch {} }, [])
  const save = (p: Position[]) => { setPos(p); try { localStorage.setItem('lp-positions', JSON.stringify(p)) } catch {} }

  useEffect(() => {
    if (!publicKey) { setBal(null); return }
    ;(async () => {
      try {
        const [lamports, accts] = await Promise.all([connection.getBalance(publicKey), connection.getParsedTokenAccountsByOwner(publicKey, { programId: TOKEN_PROGRAM })])
        const list = accts.value.map((a) => a.account.data.parsed.info.tokenAmount)
        setBal({ sol: lamports / 1e9, tokens: list.filter((t: any) => t.decimals > 0 && +t.uiAmount > 0).length, nfts: list.filter((t: any) => t.decimals === 0 && t.amount === '1').length })
      } catch { setBal(null) }
    })()
  }, [publicKey, connection])

  const sel = rows.find((r) => r.pool.address === poolId)
  const lastPrice = sel?.candles.at(-1)?.c ?? 0
  const add = () => { if (!sel) return; save([...pos, { id: crypto.randomUUID(), pool: sel.pool.address, capital: draft.capital, lo: draft.lo || lastPrice * 0.85, hi: draft.hi || lastPrice * 1.15, entry: lastPrice }]) }

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <div className="space-y-4">
        <Card className="space-y-3 p-6">
          <div className="font-medium">Wallet</div>
          {!publicKey && <button onClick={() => setVisible(true)} className="w-full rounded-2xl bg-ink py-3 text-sm font-medium text-white">Connect wallet</button>}
          {bal && <div className="text-sm text-mute">{bal.sol.toFixed(3)} SOL · {bal.tokens} tokens · <b className="text-ink">{bal.nfts}</b> NFTs that may be LP positions (Orca / Raydium CLMM mint one per position).</div>}
          <p className="text-xs leading-relaxed text-mute">Balances are read live. Decoding each position's range needs the Orca / Raydium SDK (see README). Until then, add a position below to get alerts.</p>
        </Card>
        <Card className="space-y-3 p-6">
          <div className="font-medium">Track a position</div>
          <Dropdown className="w-full" value={poolId} onChange={setPoolId} options={rows.map((r) => ({ value: r.pool.address, label: `${r.pool.name} · ${r.pool.dex}` }))} />
          <Num label="Capital" value={draft.capital} onChange={(n) => setDraft({ ...draft, capital: n })} suffix="USD" />
          <Num label="Lower price (blank = -15%)" value={draft.lo} onChange={(n) => setDraft({ ...draft, lo: n })} />
          <Num label="Upper price (blank = +15%)" value={draft.hi} onChange={(n) => setDraft({ ...draft, hi: n })} />
          <button onClick={add} className="w-full rounded-2xl bg-ink py-3 text-sm font-medium text-white">Add position</button>
        </Card>
      </div>
      <div className="space-y-4">
        {pos.length === 0 && <Card className="p-8 text-sm text-mute">No positions yet. Add one to see how much of the last 7 days it spent in range and whether fee income is collapsing.</Card>}
        {pos.map((p) => {
          const r = rows.find((x) => x.pool.address === p.pool); if (!r) return null
          const c = r.candles, price = c.at(-1)?.c ?? 0, inRange = price >= p.lo && price <= p.hi
          const last7 = c.slice(-7), outFrac = last7.length ? last7.filter((d) => d.c < p.lo || d.c > p.hi).length / last7.length : 0
          const trend = mean(last7.map((d) => d.v)) / (mean(c.slice(-37, -7).map((d) => d.v)) || 1) - 1
          const edge = inRange ? Math.min(price - p.lo, p.hi - price) / price : 0
          const bad = !inRange || outFrac > 0.5 || trend < -0.5
          return (
            <Card key={p.id} className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><div className="font-medium">{r.pool.name} <span className="text-sm capitalize text-mute">· {r.pool.dex}</span></div><div className="text-xs text-mute">{usd(p.capital)} · {p.lo.toFixed(2)} – {p.hi.toFixed(2)}</div></div>
                <div className="flex items-center gap-2"><Pill tone={inRange ? 'up' : 'down'}>{inRange ? 'in range' : 'out of range'}</Pill><button onClick={() => save(pos.filter((x) => x.id !== p.id))} className="text-xs text-mute">Remove</button></div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                <div><div className="text-xs text-mute">Out of range (7d)</div><div className="text-xl font-medium sm:text-2xl">{pct(outFrac, 0)}</div></div>
                <div><div className="text-xs text-mute">Pool volume vs prior 30d</div><div className={`text-xl font-medium sm:text-2xl ${trend < 0 ? 'text-down' : 'text-up'}`}>{pct(trend, 0)}</div></div>
                <div><div className="text-xs text-mute">Distance to edge</div><div className="text-xl font-medium sm:text-2xl">{inRange ? pct(edge, 1) : '—'}</div></div>
              </div>
              <div className={`mt-4 rounded-2xl p-3 text-sm ${bad ? 'bg-down-soft text-down' : 'bg-up-soft text-up'}`}>
                {!inRange ? `Price is outside your range, so this position earns no fees. ${pct(outFrac, 0)} of the last 7 days were out of range.` : trend < -0.5 ? `Pool volume is down ${pct(Math.abs(trend), 0)}, so fee income is collapsing even though you are in range.` : outFrac > 0.5 ? 'This position spent most of the week out of range.' : 'Healthy: in range with steady volume.'}
              </div>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
