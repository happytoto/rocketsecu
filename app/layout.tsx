import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import './fonts.css'
import './globals.css'

export const metadata: Metadata = {
  title: {
    default: '로켓시큐',
    template: '%s | 로켓시큐',
  },
  description:
    '보안인증컨설팅, 해킹대응, 취약점점검, 기술인력을 한 창구에서 맡는 로켓시큐.',
}

export const viewport: Viewport = {
  themeColor: '#050505',
  colorScheme: 'dark',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  )
}
