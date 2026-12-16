'use client'
import { useEffect, useReducer } from 'react'

// Batches every logo request made in the same moment into one /api/logos call and remembers the answers for the session.
const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const cache = new Map<string, string | null>(), inflight = new Set<string>(), queue = new Set<string>(), subs = new Set<() => void>()
let timer: ReturnType<typeof setTimeout> | undefined

async function flush() {
  const keys = [...queue]; queue.clear()
  for (let i = 0; i < keys.length; i += 25) {
    const chunk = keys.slice(i, i + 25), qs = new URLSearchParams()
    const mints = chunk.filter((k) => MINT.test(k)), syms = chunk.filter((k) => !MINT.test(k))
    if (mints.length) qs.set('mints', mints.join(','))
    if (syms.length) qs.set('symbols', syms.join(','))
    try { const j = await (await fetch(`/api/logos?${qs}`)).json(); chunk.forEach((k) => cache.set(k, j.logos?.[k]?.url ?? null)) }
    catch { chunk.forEach((k) => cache.set(k, null)) }
    chunk.forEach((k) => inflight.delete(k)); subs.forEach((f) => f())
  }
}

/** string = logo url, null = none found, undefined = still loading. Key is a Solana mint or an upper-case symbol. */
export function useLogo(key?: string | null) {
  const [, bump] = useReducer((x: number) => x + 1, 0)
  useEffect(() => {
    if (!key) return
    subs.add(bump)
    if (!cache.has(key) && !inflight.has(key)) { inflight.add(key); queue.add(key); if (timer) clearTimeout(timer); timer = setTimeout(flush, 40) }
    return () => { subs.delete(bump) }
  }, [key])
  return key ? cache.get(key) : null
}
