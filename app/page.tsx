import type { Metadata } from 'next'
import { ApplySection } from '@/components/home/ApplySection'
import { CoreSection } from '@/components/home/CoreSection'
import { HomeRocket } from '@/components/home/HomeRocket'
import { ServiceList } from '@/components/home/ServiceList'
import { buildHomeModel } from '@/components/home/model'
import { getContent, listContent } from '@/lib/content'

const TITLE_ID = 'home-title'

/** 스크립트가 꺼진 브라우저에서 목록 위에 두는 분해도의 설명. RocketSequence의 기본 설명과 같다 */
const EXPLODED_ALT = '분해된 로켓. 위에 노즈와 링, 양옆에 외피, 가운데에 코어, 아래에 엔진이 있다.'

/*
 * 스크립트가 꺼진 브라우저: 로켓이 분해되지 않으니 긴 스크롤 구간을 없애고(조립된 로켓과 제목 한 화면),
 * 그림 위 라벨과 스크롤 안내를 치우고, 서비스 목록을 화면 크기와 상관없이 보인다.
 */
const NO_SCRIPT_CSS = [
  '[data-rocket]{--rocket-scroll-screens:0 !important}',
  '[data-home-marks],[data-home-hint]{display:none !important}',
  '[data-home-services]{display:block !important}',
].join('')

async function loadHome() {
  const [site, services] = await Promise.all([getContent('site', 'main'), listContent('services')])
  if (!site) throw new Error('콘텐츠 site/main이 없습니다.')
  return { site, model: buildHomeModel(site, services) }
}

export async function generateMetadata(): Promise<Metadata> {
  const { site } = await loadHome()
  return { description: site.brand.description }
}

export default async function HomePage() {
  const { model } = await loadHome()

  return (
    <main>
      <noscript>
        <style>{NO_SCRIPT_CSS}</style>
      </noscript>

      {/* 조립된 로켓과 제목 → 분해 → 서비스 넷. 제목이 말하는 "네 가지 일"이 이 칸의 내용이다. */}
      <section aria-labelledby={TITLE_ID}>
        <HomeRocket hero={model.hero} services={model.services} extent={model.extent} titleId={TITLE_ID} />
        <ServiceList services={model.services} explodedAlt={EXPLODED_ALT} />
      </section>

      <CoreSection core={model.core} />
      <ApplySection closing={model.closing} />
    </main>
  )
}
