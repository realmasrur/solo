'use client'
import { useEffect, useRef, useState } from 'react'

export type Opt = { value: string; label: string }

export default function Dropdown({ value, options, onChange, prefix, className = '', align = 'left' }: {
  value: string; options: Opt[]; onChange: (v: string) => void; prefix?: string; className?: string; align?: 'left' | 'right'
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key) }
  }, [open])
  const cur = options.find((o) => o.value === value)
  return (
    <div ref={ref} className={`relative inline-block ${className}`}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 rounded-2xl border border-black/5 bg-white px-4 py-2.5 text-sm font-medium shadow-card">
        <span className="truncate">{prefix && <span className="mr-1.5 font-normal text-mute">{prefix}</span>}{cur?.label ?? '—'}</span>
        <svg viewBox="0 0 20 20" className={`h-4 w-4 shrink-0 text-mute transition ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 8l5 5 5-5" /></svg>
      </button>
      {open && (
        <ul role="listbox" className={`absolute z-30 mt-2 max-h-72 min-w-full overflow-auto rounded-2xl border border-black/5 bg-white p-1.5 shadow-card ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {options.map((o) => (
            <li key={o.value} role="option" aria-selected={o.value === value}>
              <button type="button" onClick={() => { onChange(o.value); setOpen(false) }}
                className={`flex w-full items-center justify-between gap-6 whitespace-nowrap rounded-xl px-3 py-2 text-left text-sm hover:bg-[#F2F2F2] ${o.value === value ? 'bg-accent-soft font-medium text-accent' : ''}`}>
                {o.label}{o.value === value && <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M4 10l4 4 8-8" /></svg>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
