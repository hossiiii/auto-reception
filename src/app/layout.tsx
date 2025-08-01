import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'AI Reception System',
  description: 'AI-powered reception system with voice interaction and calendar integration',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  )
}