const LINKS = [
  ['CoinGecko onchain API', 'https://docs.coingecko.com/reference/onchain-introduction'], ['Solana docs', 'https://solana.com/docs'],
  ['Orca', 'https://www.orca.so'], ['Raydium', 'https://raydium.io'], ['Meteora', 'https://www.meteora.ag'],
]
export default function Footer({ onHelp, onTour }: { onHelp: () => void; onTour: () => void }) {
  return (
    <footer id="tour-footer" className="mt-10 rounded-3xl border border-black/5 bg-white p-6 shadow-card">
      <div className="grid gap-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <img src="/solo-logo.png" alt="Solo" className="h-6 w-auto" />
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-mute">Solana LP risk & fee optimizer. See which pools are worth your liquidity, and which ones died.</p>
        </div>
        <div>
          <div className="mb-3 text-sm font-medium">Solo</div>
          <div className="flex flex-col items-start gap-2 text-sm text-mute">
            <button onClick={onHelp} className="hover:text-ink">Help center</button>
            <button onClick={onTour} className="hover:text-ink">Take the tour</button>
          </div>
        </div>
        <div>
          <div className="mb-3 text-sm font-medium">Resources</div>
          <div className="flex flex-col gap-2 text-sm text-mute">
            {LINKS.map(([l, h]) => <a key={l} href={h} target="_blank" rel="noreferrer" className="hover:text-ink">{l}</a>)}
          </div>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-xs text-mute">
        <span>© 2026 Solo. Market data from CoinGecko.</span>
        <span>Estimates from historical data, not financial advice. Liquidity providing can lose money.</span>
      </div>
    </footer>
  )
}
