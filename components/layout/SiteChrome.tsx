'use client'

import { usePathname } from 'next/navigation'
import { EmergencyBar } from './EmergencyBar'
import { SiteHeader } from './SiteHeader'
import type { EmergencyModel, HeaderModel } from './chrome'
import { showsEmergencyBar } from './nav'

export interface SiteChromeProps {
  /** 서버(app/layout.tsx)가 콘텐츠에서 읽어 내려 준 값 */
  header: HeaderModel
  emergency: EmergencyModel
}

/** 지금 주소를 읽어 긴급 접수 바를 둘지 정하고 헤더에 넘긴다. */
export function SiteChrome({ header, emergency }: SiteChromeProps) {
  const pathname = usePathname()
  return (
    <>
      {showsEmergencyBar(pathname, header.services) ? <EmergencyBar emergency={emergency} /> : null}
      <SiteHeader header={header} pathname={pathname} />
    </>
  )
}
