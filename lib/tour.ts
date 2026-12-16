// Product tour with driver.js. Runs only when the user asks for it (profile menu, help center or footer).
export async function startTour() {
  const { driver } = await import('driver.js')
  const d = driver({
    showProgress: true, animate: true, allowClose: true, overlayOpacity: 0.45, stagePadding: 8, stageRadius: 20, popoverClass: 'solo-tour',
    nextBtnText: 'Next', prevBtnText: 'Back', doneBtnText: 'Done',
    steps: [
      { element: '#tour-brand', popover: { title: 'Welcome to Solo', description: 'Solo helps you decide which Solana liquidity pools are worth your money, and shows the ones that died so you are not fooled by survivors.', side: 'bottom', align: 'start' } },
      { element: '#tour-tabs', popover: { title: 'Five views', description: 'All pools to browse everything. Pair pools to compare one pair. Planner to simulate fees vs impermanent loss. Dead pools to spot failures. Risk to watch your positions.', side: 'bottom', align: 'start' } },
      { element: '#tour-stats', popover: { title: 'Market snapshot', description: 'Pool count, total liquidity (TVL) and 24h volume for whatever your filters currently show.', side: 'bottom' } },
      { element: '#tour-filters', popover: { title: 'Search and filter', description: 'Search by pair or pool address, filter by DEX or minimum liquidity, and sort by TVL, volume, estimated APR, 24h change or age.', side: 'bottom' } },
      { element: '#tour-table', popover: { title: 'Every pool, in detail', description: 'Fee tier, price, volume, TVL, turnover, estimated fee APR, transactions and age. Press Analyze on any row to backtest it and open it in the Planner.', side: 'top' } },
      { element: '#tour-ask', popover: { title: 'Ask Solo', description: 'Ask questions in plain English, such as which pools beat HODL last month or the best range for SOL/USDC on Orca. Answers come with the numbers, a chart and shortcuts into the Planner.', side: 'bottom', align: 'end' } },
      { element: '#tour-profile', popover: { title: 'Your profile', description: 'Connect a wallet (Solo only reads balances, it never asks you to sign). Open the profile menu for settings, the help center and this tour.', side: 'bottom', align: 'end' } },
      { element: '#tour-footer', popover: { title: 'Need a refresher?', description: 'The tour only runs when you ask for it. Reopen it any time from the profile menu or from here.', side: 'top' } },
    ],
  })
  d.drive()
}
