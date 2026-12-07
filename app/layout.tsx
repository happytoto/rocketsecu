import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { SiteChrome } from '@/components/layout/SiteChrome'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteMain, SkipLink } from '@/components/layout/SiteMain'
import { loadChrome } from '@/components/layout/load-chrome'
import './fonts.css'
import './tokens.css'
import './globals.css'

export async function generateMetadata(): Promise<Metadata> {
  const { brand } = await loadChrome()
  return {
    title: {
      default: brand.name,
      template: `%s | ${brand.name}`,
    },
    description: brand.description,
  }
}

export const viewport: Viewport = {
  // app/tokens.css의 --bg와 같은 값. 메타 태그는 CSS 변수를 못 읽는다.
  themeColor: '#050505',
  colorScheme: 'dark',
}

// 헤더, 긴급 접수 바, 하단의 문구와 서비스 목록은 콘텐츠에서 읽는다(site/main과 services).
// 헤더는 주소를 읽는 클라이언트 부품이라, 여기서 읽은 값을 props로 내린다.
export default async function RootLayout({ children }: { children: ReactNode }) {
  const { chrome } = await loadChrome()
  return (
    <html lang="ko">
      <body>
        <SkipLink />
        <SiteChrome header={chrome.header} emergency={chrome.emergency} />
        <SiteMain>{children}</SiteMain>
        <SiteFooter footer={chrome.footer} />
      </body>
    </html>
  )
}
