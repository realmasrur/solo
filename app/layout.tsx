import './globals.css'
import 'driver.js/dist/driver.css'
import { Inter } from 'next/font/google'
import Providers from '@/components/Providers'
const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
export const viewport = { width: 'device-width', initialScale: 1 }
export const metadata = { title: 'Solo · Solana LP risk & fee optimizer', description: 'Find Solana liquidity pools worth providing to, and see the ones that died.' }
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body className={`${inter.variable} font-sans`}><Providers>{children}</Providers></body></html>)
}
