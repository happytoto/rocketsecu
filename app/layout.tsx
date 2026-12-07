import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { SiteChrome } from '@/components/layout/SiteChrome'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteMain, SkipLink } from '@/components/layout/SiteMain'
import './fonts.css'
import './tokens.css'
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
  // app/tokens.css의 --bg와 같은 값. 메타 태그는 CSS 변수를 못 읽는다.
  themeColor: '#050505',
  colorScheme: 'dark',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <SkipLink />
        <SiteChrome />
        <SiteMain>{children}</SiteMain>
        <SiteFooter />
      </body>
    </html>
  )
}
