import { Card } from './ui'

const STEPS = [
  'Browse every pool in All pools. Search, filter by DEX or liquidity, and sort.',
  'Press Analyze on a pool to backtest it and open it in the Planner.',
  'In the Planner, set your capital, price range and horizon, then compare fees against impermanent loss across price paths.',
  'Check Dead pools before trusting a high APR. It shows pools that faded and what survivors-only results hide.',
  'Connect a wallet and add positions in Risk to get out-of-range and fee-collapse alerts.',
  'Tap Ask Solo (top right, next to the wallet button) to ask questions in plain English, like "which pools beat HODL last month?".',
]
const TERMS: [string, string][] = [
  ['Fee APR', 'Yearly fees as a share of liquidity, estimated from recent volume × fee tier ÷ TVL. It is a snapshot, not a promise.'],
  ['Turnover', '24h volume ÷ TVL. Higher means each dollar of liquidity is earning more fees.'],
  ['Days in range', 'How long price stayed inside your range. Concentrated positions only earn fees while in range.'],
  ['Impermanent loss (IL)', 'How much less your position is worth than simply holding the two tokens.'],
  ['Confidence', 'High, Medium or Low, based on how steady volume and volatility were and how many backtest windows back the numbers. Dead or dying pools are always Low.'],
  ['Best historical range', 'The range width (from ±5% to full range) that beat simply holding by the most in past windows. It is a hindsight pick, not a forecast.'],
  ['Net per window', 'Fees earned plus IL over a backtest window (7, 30 or 90 days). Positive means fees beat IL.'],
  ['Dead / dying / fee trap', 'Dead: no volume for 14+ days or under $1K liquidity. Dying: volume below 10% of its peak. Fee trap: high APR but negative net result.'],
]

export default function HelpModal({ onClose, onTour }: { onClose: () => void; onTour: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4" onMouseDown={onClose}>
      <Card className="max-h-[88vh] w-full max-w-lg overflow-y-auto p-6">
        <div onMouseDown={(e) => e.stopPropagation()} className="space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3"><img src="/solo-mark.png" alt="" className="h-9 w-auto" /><div><div className="text-lg font-medium">Help center</div><div className="text-sm text-mute">How to use Solo, and how to read the numbers.</div></div></div>
            <button onClick={onClose} aria-label="Close" className="rounded-full bg-[#F1F1F2] px-3 py-1 text-sm">Close</button>
          </div>
          <section>
            <div className="mb-2 text-sm font-medium">Getting started</div>
            <ol className="space-y-2 text-sm leading-relaxed text-mute">
              {STEPS.map((s, i) => <li key={i} className="flex gap-3"><span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-medium text-accent">{i + 1}</span>{s}</li>)}
            </ol>
          </section>
          <section>
            <div className="mb-2 text-sm font-medium">Reading the numbers</div>
            <dl className="space-y-2.5 text-sm leading-relaxed">
              {TERMS.map(([t, d]) => <div key={t}><dt className="font-medium">{t}</dt><dd className="text-mute">{d}</dd></div>)}
            </dl>
          </section>
          <section className="rounded-2xl bg-[#F6F6F6] p-4 text-sm leading-relaxed text-mute">
            <div className="mb-1 font-medium text-ink">Good to know</div>
            Solo only reads your wallet balances and never asks you to sign a transaction. Backtests use daily candles and assume constant liquidity, so treat results as estimates. If you see a demo-data banner, no CoinGecko key is set.
          </section>
          <button onClick={onTour} className="w-full rounded-2xl bg-ink py-3 text-sm font-medium text-white">Take the guided tour</button>
        </div>
      </Card>
    </div>
  )
}
