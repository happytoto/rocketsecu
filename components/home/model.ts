// 첫 화면이 쓰는 값을 콘텐츠에서 골라 묶는다. 문구는 전부 콘텐츠에서 온다.
// 서버에서 만들어 화면 부품에 props로 넘긴다(클라이언트 부품에는 이 값만 간다).

import { ROCKET_EXPLODED_EXTENT, ROCKET_MODULES } from '@/content/rocket-map'
import type { RocketBox, RocketPoint } from '@/content/rocket-map'
import { isUnverified } from '@/content/schema'
import type { ApplyForm, Service, ServiceModule, Site } from '@/content/schema'

/** 그림 위 라벨이 놓이는 쪽과, 지시선 위에 얹을지 아래에 걸지 */
export interface CalloutPlacement {
  side: 'left' | 'right'
  hang: 'above' | 'below'
}

/**
 * 모듈마다 라벨이 놓이는 자리.
 * 왼쪽 여백에 노즈(위)와 좌측 외피(가운데), 오른쪽 여백에 우측 외피(가운데)와 엔진(아래)을 둔다.
 * 노즈는 화면 맨 위에 있어 글자를 지시선 아래에 건다.
 */
const CALLOUT_PLACEMENT: Record<ServiceModule, CalloutPlacement> = {
  nose: { side: 'left', hang: 'below' },
  shellLeft: { side: 'left', hang: 'above' },
  shellRight: { side: 'right', hang: 'above' },
  engine: { side: 'right', hang: 'above' },
}

export interface HomeService {
  id: string
  /** 서비스 화면 주소 */
  href: string
  name: string
  /** 로켓 부품 이름 */
  part: string
  /** 분해도에서 이 모듈에 붙는 한 줄 */
  line: string | null
  /** 이 서비스가 맡는 로켓 모듈. 콘텐츠와 좌표표가 같은 이름을 쓴다 */
  module: ServiceModule
  point: RocketPoint
  box: RocketBox
  placement: CalloutPlacement
}

export interface HomeApplyChoice {
  id: string
  /** 그 서비스 화면의 신청 칸 */
  href: string
  name: string
  /** 그 서비스의 신청 버튼 문구 */
  action: string
}

export interface HomeModel {
  hero: { title: string; lead: string | null; scrollHint: string }
  /** 분해도 위에서 아래 순서(콘텐츠의 modules 순서) */
  services: HomeService[]
  /** 분해도의 가로 범위. 라벨은 이 바깥 여백에 놓인다 */
  extent: { x0: number; x1: number }
  core: {
    title: string
    lead: string | null
    part: string
    point: RocketPoint
    items: { key: string; name: string; benefit: string }[]
  }
  closing: {
    eyebrow: string | null
    title: string
    lead: string | null
    /** 어느 서비스인지 모를 때 쓰는 일반 문의 양식. 이 칸의 주인공이다 */
    form: ApplyForm
    /** 서비스를 이미 정한 방문자가 그 서비스의 신청 칸으로 바로 가는 길 */
    direct: {
      title: string
      /** 메뉴와 같은 순서(서비스 문서의 order). 긴급 접수와 같은 곳으로 가는 줄은 뺀다 */
      choices: HomeApplyChoice[]
    }
    emergency: { label: string; href: string }
  }
}

/** 서비스 화면의 신청 칸 id. 메뉴와 긴급 접수 바도 이 id로 온다 */
const APPLY_ANCHOR = 'apply'

/** 확인되지 않은 값("확인 필요")은 화면에 내보이지 않는다. */
function shown(value: string): string | null {
  return isUnverified(value) ? null : value
}

function required(value: string, where: string): string {
  if (isUnverified(value)) throw new Error(`첫 화면: ${where} 값이 아직 "확인 필요"입니다.`)
  return value
}

export function buildHomeModel(site: Site, services: Service[]): HomeModel {
  const byId = new Map(services.map((service) => [service.id, service]))
  const { hero, modules, core, closing } = site.home

  const homeServices = modules.map((entry): HomeService => {
    const service = byId.get(entry.service)
    if (!service) throw new Error(`첫 화면: 모듈 ${entry.module}이 가리키는 서비스 ${entry.service}가 없습니다.`)
    const mapped = ROCKET_MODULES[entry.module]
    return {
      id: service.id,
      href: `/${service.id}`,
      name: required(service.name, `services/${service.id}.name`),
      part: mapped.part,
      line: shown(entry.line),
      module: entry.module,
      point: mapped.point,
      box: mapped.box,
      placement: CALLOUT_PLACEMENT[entry.module],
    }
  })

  return {
    hero: {
      title: required(hero.title, 'home.hero.title'),
      lead: shown(hero.lead),
      scrollHint: hero.scrollHint,
    },
    services: homeServices,
    extent: { x0: ROCKET_EXPLODED_EXTENT.x0, x1: ROCKET_EXPLODED_EXTENT.x1 },
    core: {
      title: required(core.title, 'home.core.title'),
      lead: shown(core.lead),
      part: ROCKET_MODULES.core.part,
      point: ROCKET_MODULES.core.point,
      items: core.items
        .filter((item) => !isUnverified(item.name) && !isUnverified(item.benefit))
        .map((item) => ({ key: item.key, name: item.name, benefit: item.benefit })),
    },
    closing: {
      eyebrow: shown(closing.eyebrow),
      title: required(closing.title, 'home.closing.title'),
      lead: shown(closing.lead),
      form: closing.form,
      direct: {
        title: required(closing.direct.title, 'home.closing.direct.title'),
        choices: services
          .filter((service) => homeServices.some((item) => item.id === service.id))
          .map((service) => ({
            id: service.id,
            href: `/${service.id}#${APPLY_ANCHOR}`,
            name: service.name,
            action: required(service.motion.cta.label, `services/${service.id}.motion.cta.label`),
          }))
          // 긴급 접수 버튼이 같은 신청 칸으로 간다. 같은 곳으로 가는 길을 두 번 놓지 않는다.
          .filter((choice) => choice.href !== closing.emergency.href),
      },
      emergency: { label: closing.emergency.label, href: closing.emergency.href },
    },
  }
}
