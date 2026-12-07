'use client'

import { usePathname } from 'next/navigation'
import { EmergencyBar } from './EmergencyBar'
import { SiteHeader } from './SiteHeader'
import { showsEmergencyBar } from './nav'

/** 지금 주소를 읽어 긴급 접수 바를 둘지 정하고 헤더에 넘긴다. */
export function SiteChrome() {
  const pathname = usePathname()
  return (
    <>
      {showsEmergencyBar(pathname) ? <EmergencyBar /> : null}
      <SiteHeader pathname={pathname} />
    </>
  )
}
