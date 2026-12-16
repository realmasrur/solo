'use client'
import { useEffect, useRef, useState } from 'react'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { useWalletModal } from '@solana/wallet-adapter-react-ui'

const Ico = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
const I = {
  copy: 'M9 9h10v10H9zM5 15V5h10', ext: 'M14 4h6v6M20 4l-9 9M18 14v5H5V6h5', swap: 'M7 7h13M16 3l4 4-4 4M17 17H4M8 13l-4 4 4 4',
  settings: 'M8 7h8a5 5 0 010 10H8A5 5 0 018 7zM8 14a2 2 0 100-4 2 2 0 000 4z', info: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5M12 8h.01',
  tour: 'M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5L12 3z', out: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9', wallet: 'M3 7h16a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7zM3 7l12-3v3M17 13h.01',
}

export const Avatar = ({ size = 36 }: { size?: number }) => (
  <span className="inline-block shrink-0 rounded-full p-[2px]" style={{ background: 'linear-gradient(135deg,#E8590C,#F6A96B 50%,#3B82F6)' }}>
    <span className="block rounded-full bg-white p-[2px]">
      <img src="/profile.jpg" alt="Profile" className="block rounded-full object-cover" style={{ width: size, height: size }} />
    </span>
  </span>
)

export default function ProfileMenu({ onSettings, onHelp, onTour, leading }: { onSettings: () => void; onHelp: () => void; onTour: () => void; leading?: React.ReactNode }) {
  const { publicKey, wallet, disconnect, connecting } = useWallet()
  const { setVisible } = useWalletModal(); const { connection } = useConnection()
  const [open, setOpen] = useState(false); const [sol, setSol] = useState<number | null>(null); const [copied, setCopied] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const addr = publicKey?.toBase58()
  const short = addr ? `${addr.slice(0, 4)}…${addr.slice(-4)}` : ''
  const icon = wallet?.adapter.icon

  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key) }
  }, [open])
  useEffect(() => { setSol(null); if (publicKey) connection.getBalance(publicKey).then((l) => setSol(l / 1e9)).catch(() => {}) }, [publicKey, connection])

  const copy = () => { if (!addr) return; navigator.clipboard?.writeText(addr).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1500) }
  const Item = ({ icon: d, label, onClick, href, danger }: { icon: string; label: string; onClick?: () => void; href?: string; danger?: boolean }) => {
    const cls = `flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-[15px] hover:bg-[#F2F2F2] ${danger ? 'text-down' : ''}`
    return href ? <a href={href} target="_blank" rel="noreferrer" className={cls}><Ico d={d} />{label}</a>
      : <button className={cls} onClick={() => { onClick?.(); setOpen(false) }}><Ico d={d} />{label}</button>
  }
  const chip = 'rounded-full border border-black/5 bg-white shadow-card'

  return (
    <div id="tour-profile" ref={ref} className="relative flex items-center gap-1.5 sm:gap-2">
      {leading}
      {addr ? (
        <>
          <button onClick={copy} title="Copy address" className={`${chip} px-3 py-2 text-xs font-medium sm:px-4 sm:py-2.5 sm:text-sm`}>{copied ? 'Copied' : short}</button>
          <span title={wallet?.adapter.name} className={`${chip} flex h-9 w-9 items-center justify-center sm:h-10 sm:w-10`}>{icon && <img src={icon} alt={wallet?.adapter.name} className="h-5 w-5 rounded-md" />}</span>
        </>
      ) : (
        <button onClick={() => setVisible(true)} className="rounded-full bg-ink px-3.5 py-2.5 text-xs font-medium text-white sm:px-4 sm:text-sm">{connecting ? 'Connecting…' : 'Connect wallet'}</button>
      )}
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Profile menu" className="rounded-full"><Avatar size={36} /></button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-3xl border border-black/5 bg-white/95 p-2 shadow-card backdrop-blur">
          <div className="flex items-center gap-3 rounded-2xl bg-[#F4F4F4] p-3">
            <Avatar size={36} />
            <div className="min-w-0">
              {addr ? (<>
                <div className="flex items-center gap-1.5 text-sm font-medium">{icon && <img src={icon} alt="" className="h-4 w-4 rounded" />}{wallet?.adapter.name}</div>
                <div className="text-xs text-mute">{short} · {sol == null ? '…' : `${sol.toFixed(3)} SOL`}</div>
              </>) : (<><div className="text-sm font-medium">Not connected</div><div className="text-xs text-mute">Connect to track your positions</div></>)}
            </div>
          </div>
          <div className="mt-1">
            {addr ? (<>
              <Item icon={I.copy} label={copied ? 'Address copied' : 'Copy address'} onClick={copy} />
              <Item icon={I.ext} label="View on Solscan" href={`https://solscan.io/account/${addr}`} />
              <Item icon={I.swap} label="Switch wallet" onClick={() => setVisible(true)} />
            </>) : <Item icon={I.wallet} label="Connect wallet" onClick={() => setVisible(true)} />}
            <Item icon={I.settings} label="Settings" onClick={onSettings} />
          </div>
          <div className="my-1.5 border-t border-line" />
          <Item icon={I.info} label="Help center" onClick={onHelp} />
          <Item icon={I.tour} label="Take the tour" onClick={onTour} />
          {addr && <Item icon={I.out} label="Disconnect" danger onClick={() => { disconnect().catch(() => {}) }} />}
        </div>
      )}
    </div>
  )
}
