import { Card, Num, Seg } from './ui'

export type Settings = { capital: number; w: number; H: number }

export default function SettingsModal({ s, onChange, onClose }: { s: Settings; onChange: (s: Settings) => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4" onMouseDown={onClose}>
      <Card className="w-full max-w-sm space-y-4 p-6" >
        <div onMouseDown={(e) => e.stopPropagation()} className="space-y-4">
          <div className="text-lg font-medium">Settings</div>
          <Num label="Default capital" value={s.capital} onChange={(n) => onChange({ ...s, capital: n })} suffix="USD" />
          <Num label="Default range (± from entry)" value={Math.round(s.w * 100)} onChange={(n) => onChange({ ...s, w: Math.min(0.9, Math.max(0.01, n / 100)) })} suffix="%" />
          <div><div className="mb-1 text-xs text-mute">Horizon</div><Seg value={`${s.H}d`} options={['7d', '30d', '90d']} onChange={(v) => onChange({ ...s, H: parseInt(v) })} /></div>
          <p className="text-xs text-mute">Saved in this browser. Used by the backtest and the planner.</p>
          <button onClick={onClose} className="w-full rounded-2xl bg-ink py-3 text-sm font-medium text-white">Done</button>
        </div>
      </Card>
    </div>
  )
}
