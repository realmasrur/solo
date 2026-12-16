'use client'
import { useState } from 'react'
import { useLogo } from '@/lib/useLogo'
import { TOKENS } from '@/lib/tokens'

const PALETTE = ['#E8590C', '#3B82F6', '#16A34A', '#8A8F98', '#F5B83D', '#DC2626']
export const pairSymbols = (name: string): [string, string] => { const p = name.replace(/\s*\d+(\.\d+)?%$/, '').split('/').map((s) => s.trim()); return [p[0] || '?', p[1] || '?'] }

/** CoinGecko logo for a token. Pass the mint when you have it, otherwise the symbol. Falls back to a letter badge. */
export default function TokenLogo({ symbol, mint, size = 28, className = '' }: { symbol?: string; mint?: string; size?: number; className?: string }) {
  const key = mint ?? (symbol ? TOKENS[symbol] ?? symbol.toUpperCase() : null)
  const url = useLogo(key)
  const [bad, setBad] = useState(false)
  const box = { width: size, height: size }
  if (url && !bad) return <img src={url} alt={symbol ?? ''} width={size} height={size} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)} style={box} className={`shrink-0 rounded-full bg-white object-cover ring-1 ring-black/10 ${className}`} />
  const sym = (symbol ?? '?').toUpperCase(), color = PALETTE[[...sym].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length]
  return <span aria-label={symbol} style={{ ...box, background: `${color}22`, color, fontSize: size * 0.42 }} className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-1 ring-black/5 ${className} ${url === undefined ? 'animate-pulse' : ''}`}>{sym.charAt(0)}</span>
}

/** Two overlapping token logos for a pool, e.g. SOL / USDC. */
export function PairLogo({ name, base, quote, size = 28 }: { name: string; base?: string; quote?: string; size?: number }) {
  const [a, b] = pairSymbols(name)
  return (
    <span className="inline-flex shrink-0 items-center">
      <TokenLogo symbol={a} mint={base} size={size} />
      <span className="-ml-2.5 rounded-full ring-2 ring-white"><TokenLogo symbol={b} mint={quote} size={size} /></span>
    </span>
  )
}
