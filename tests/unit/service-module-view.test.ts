import { describe, expect, it } from 'vitest'
import { FRAME_SETS } from '@/components/rocket/sequence'
import type { RocketVariant } from '@/components/rocket/sequence'
import { ROCKET_MAP_ID, modulePoster, moduleView, moduleWindow, viewOverlap } from '@/components/service/module-view'
import { ROCKET_FRAME, ROCKET_MODULES } from '@/content/rocket-map'
import { SERVICE_MODULES } from '@/content/schema'

const VARIANTS: RocketVariant[] = ['pc', 'mobile']
const cases = SERVICE_MODULES.flatMap((module) => VARIANTS.map((variant) => [module, variant] as const))

describe('서비스 화면의 큰 그림', () => {
  it('콘텐츠의 모듈 이름 넷이 좌표표의 모듈 하나씩에 이어진다', () => {
    const ids = SERVICE_MODULES.map((module) => ROCKET_MAP_ID[module])
    expect(new Set(ids).size).toBe(4)
    for (const id of ids) expect(ROCKET_MODULES[id].service).not.toBeNull()
    expect(ROCKET_MODULES[ROCKET_MAP_ID.shellLeft].service).toBe('cert')
    expect(ROCKET_MODULES[ROCKET_MAP_ID.shellRight].service).toBe('response')
    expect(ROCKET_MODULES[ROCKET_MAP_ID.nose].service).toBe('check')
    expect(ROCKET_MODULES[ROCKET_MAP_ID.engine].service).toBe('talent')
  })

  it.each(cases)('%s %s: 창이 그 벌의 프레임 안에 있고 모듈 표시 자리를 담는다', (module, variant) => {
    const view = moduleView(module, variant)
    const set = FRAME_SETS[variant]
    const { point } = ROCKET_MODULES[ROCKET_MAP_ID[module]]
    const epsilon = 1e-9
    expect(view.box.x0).toBeGreaterThanOrEqual(set.cropX0 - epsilon)
    expect(view.box.x1).toBeLessThanOrEqual(set.cropX1 + epsilon)
    expect(view.box.y0).toBeGreaterThanOrEqual(-epsilon)
    expect(view.box.y1).toBeLessThanOrEqual(1 + epsilon)
    expect(point.x).toBeGreaterThan(view.box.x0)
    expect(point.x).toBeLessThan(view.box.x1)
    expect(point.y).toBeGreaterThan(view.box.y0)
    expect(point.y).toBeLessThan(view.box.y1)
    // 표시 자리가 창의 가장자리에 붙지 않는다(이름표가 잘리지 않게).
    expect(view.focus.x).toBeGreaterThan(0.1)
    expect(view.focus.x).toBeLessThan(0.9)
    expect(view.focus.y).toBeGreaterThan(0.1)
    expect(view.focus.y).toBeLessThan(0.9)
  })

  it.each(cases)('%s %s: 그림의 크기와 위치가 창과 맞는다', (module, variant) => {
    const view = moduleView(module, variant)
    const set = FRAME_SETS[variant]
    const window = moduleWindow(module, variant)
    expect(view.aspect).toBeCloseTo(window.width / window.height, 9)
    // 창의 폭을 100으로 볼 때 그림 한 장의 폭
    const setWidthPx = (set.cropX1 - set.cropX0) * ROCKET_FRAME.width
    expect(view.image.width).toBeCloseTo((setWidthPx / window.width) * 100, 6)
    expect(view.image.height).toBeCloseTo((ROCKET_FRAME.height / window.height) * 100, 6)
    // 그림이 비율을 유지한다(늘어나거나 눌리지 않는다).
    const drawnAspect = (view.image.width * view.aspect) / view.image.height
    expect(drawnAspect).toBeCloseTo(set.width / set.height, 6)
    // 그림이 창을 빈틈없이 덮는다.
    expect(view.image.left).toBeLessThanOrEqual(1e-6)
    expect(view.image.top).toBeLessThanOrEqual(1e-6)
    expect(view.image.left + view.image.width).toBeGreaterThanOrEqual(100 - 1e-6)
    expect(view.image.top + view.image.height).toBeGreaterThanOrEqual(100 - 1e-6)
    // 모듈 표시 자리가 계산한 곳에 놓인다.
    const { point } = ROCKET_MODULES[ROCKET_MAP_ID[module]]
    const inSet = (point.x - set.cropX0) / (set.cropX1 - set.cropX0)
    expect(view.image.left + inSet * view.image.width).toBeCloseTo(view.focus.x * 100, 6)
    expect(view.image.top + point.y * view.image.height).toBeCloseTo(view.focus.y * 100, 6)
  })

  it.each(VARIANTS)('%s: 네 화면의 그림이 서로 다른 곳을 보여준다', (variant) => {
    for (let i = 0; i < SERVICE_MODULES.length; i += 1) {
      for (let j = i + 1; j < SERVICE_MODULES.length; j += 1) {
        const a = moduleView(SERVICE_MODULES[i], variant)
        const b = moduleView(SERVICE_MODULES[j], variant)
        expect(viewOverlap(a.box, b.box), `${SERVICE_MODULES[i]} / ${SERVICE_MODULES[j]}`).toBeLessThan(0.5)
      }
    }
  })

  it.each(cases)('%s %s: 확대는 원본의 두 배 반을 넘지 않는다', (module, variant) => {
    // 가장 넓게 그려지는 폭(PC 660px, 휴대폰 430px에 화소 비율 2)에서 프레임 화소 하나가 차지하는 화면 화소 수
    const view = moduleView(module, variant)
    const set = FRAME_SETS[variant]
    const drawnPx = variant === 'pc' ? 660 : 430 * 2
    const sourcePx = (view.box.x1 - view.box.x0) / (set.cropX1 - set.cropX0) * set.width
    expect(drawnPx / sourcePx).toBeLessThanOrEqual(2.5)
  })

  it('PC용과 휴대폰용 마지막 프레임을 쓰고 새 그림 파일을 만들지 않는다', () => {
    const poster = modulePoster('nose')
    expect(poster.pc.src).toMatch(/^\/rocket\/pc\/0121\.webp\?v=[0-9a-f]+$/)
    expect(poster.mobile.src).toMatch(/^\/rocket\/mobile\/0061\.webp\?v=[0-9a-f]+$/)
  })
})
