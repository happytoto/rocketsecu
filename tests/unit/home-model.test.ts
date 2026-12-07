import { beforeAll, describe, expect, it } from 'vitest'
import { buildHomeModel } from '@/components/home/model'
import { ROCKET_EXPLODED_EXTENT, ROCKET_MODULES } from '@/content/rocket-map'
import { UNVERIFIED, type Service, type Site } from '@/content/schema'
import { getContent, listContent } from '@/lib/content'

describe('첫 화면이 쓰는 값', () => {
  let site: Site
  let services: Service[]

  beforeAll(async () => {
    const found = await getContent('site', 'main')
    if (!found) throw new Error('site/main이 없습니다')
    site = found
    services = await listContent('services')
  })

  it('모듈 넷을 분해도 좌표와 서비스 화면 주소에 잇는다', () => {
    const model = buildHomeModel(site, services)
    expect(model.services.map((service) => [service.mapId, service.id, service.href])).toEqual([
      ['nose', 'check', '/check'],
      ['skinLeft', 'cert', '/cert'],
      ['skinRight', 'response', '/response'],
      ['engine', 'talent', '/talent'],
    ])
    for (const service of model.services) {
      expect(service.point).toEqual(ROCKET_MODULES[service.mapId].point)
      expect(service.box).toEqual(ROCKET_MODULES[service.mapId].box)
      expect(service.part).toBe(ROCKET_MODULES[service.mapId].part)
      expect(service.name).toBe(services.find((item) => item.id === service.id)?.name)
    }
    expect(model.extent).toEqual({ x0: ROCKET_EXPLODED_EXTENT.x0, x1: ROCKET_EXPLODED_EXTENT.x1 })
  })

  it('라벨은 분해도 바깥쪽에 둔다: 기준점이 왼쪽 절반이면 왼쪽 여백, 아니면 오른쪽 여백', () => {
    const model = buildHomeModel(site, services)
    const middle = (model.extent.x0 + model.extent.x1) / 2
    for (const service of model.services) {
      if (service.mapId === 'nose' || service.mapId === 'engine') continue // 가운데 축 위의 부품
      expect(service.placement.side, service.mapId).toBe(service.point.x < middle ? 'left' : 'right')
    }
    // 화면 맨 위의 노즈만 지시선 아래에 건다.
    expect(model.services.filter((service) => service.placement.hang === 'below').map((service) => service.mapId)).toEqual([
      'nose',
    ])
  })

  it('코어는 좌표표의 코어 자리에 잇고 공통 기능 넷을 싣는다', () => {
    const model = buildHomeModel(site, services)
    expect(model.core.point).toEqual(ROCKET_MODULES.core.point)
    expect(model.core.items.map((item) => item.key)).toEqual(['payment', 'auth', 'encryption', 'content'])
  })

  it('신청 고르기는 메뉴와 같은 순서이고 각 서비스의 신청 칸으로 간다', () => {
    const model = buildHomeModel(site, services)
    expect(model.closing.choices.map((choice) => choice.href)).toEqual(services.map((service) => `/${service.id}#apply`))
    expect(model.closing.choices.map((choice) => choice.action)).toEqual(
      services.map((service) => service.motion.cta.label),
    )
    expect(model.closing.emergency).toEqual(site.home.closing.emergency)
  })

  it('확인되지 않은 보조 문구는 비우고, 없으면 안 되는 문구는 오류로 알린다', () => {
    const draft = structuredClone(site)
    draft.home.hero.lead = UNVERIFIED
    draft.home.modules[0].line = `${UNVERIFIED}: 한 줄`
    draft.home.core.items[1].benefit = UNVERIFIED
    const model = buildHomeModel(draft, services)
    expect(model.hero.lead).toBeNull()
    expect(model.services[0].line).toBeNull()
    expect(model.core.items.map((item) => item.key)).toEqual(['payment', 'encryption', 'content'])

    draft.home.hero.title = UNVERIFIED
    expect(() => buildHomeModel(draft, services)).toThrow(/home\.hero\.title/)
  })

  it('모듈이 가리키는 서비스가 없으면 오류로 알린다', () => {
    expect(() =>
      buildHomeModel(
        site,
        services.filter((service) => service.id !== 'talent'),
      ),
    ).toThrow(/talent/)
  })
})
