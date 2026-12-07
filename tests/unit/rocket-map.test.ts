import { describe, expect, it } from 'vitest'
import {
  ROCKET_EXPLODED_EXTENT,
  ROCKET_FRAME,
  ROCKET_MOBILE_CROP,
  ROCKET_MODULES,
  ROCKET_MODULE_IDS,
  ROCKET_SAFE_AREA,
  boxToMobileCrop,
  fromMobileCrop,
  progressAtFrame,
  toMobileCrop,
} from '@/content/rocket-map'
import { ROCKET_MODULES as SCHEMA_MODULES } from '@/content/schema'

describe('로켓 모듈 좌표', () => {
  it('모듈은 노즈, 좌 외피, 우 외피, 엔진, 코어 다섯 곳이다', () => {
    expect([...ROCKET_MODULE_IDS].sort()).toEqual(['core', 'engine', 'nose', 'shellLeft', 'shellRight'])
    // 콘텐츠 스키마와 같은 이름이다. 둘을 잇는 표를 두지 않는다.
    expect([...ROCKET_MODULE_IDS].sort()).toEqual([...SCHEMA_MODULES].sort())
    for (const id of ROCKET_MODULE_IDS) expect(ROCKET_MODULES[id].id).toBe(id)
  })

  it('서비스 넷이 모듈 하나씩에 붙고 코어는 서비스가 없다', () => {
    const services = ROCKET_MODULE_IDS.map((id) => ROCKET_MODULES[id].service)
    expect(services.filter(Boolean).sort()).toEqual(['cert', 'check', 'response', 'talent'])
    expect(ROCKET_MODULES.nose.service).toBe('check')
    expect(ROCKET_MODULES.shellLeft.service).toBe('cert')
    expect(ROCKET_MODULES.shellRight.service).toBe('response')
    expect(ROCKET_MODULES.engine.service).toBe('talent')
    expect(ROCKET_MODULES.core.service).toBeNull()
  })

  it.each(ROCKET_MODULE_IDS)('%s: 좌표가 프레임 안이고 표시 자리가 영역 안에 있다', (id) => {
    const { point, box } = ROCKET_MODULES[id]
    for (const value of [point.x, point.y, box.x0, box.y0, box.x1, box.y1]) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(1)
    }
    expect(box.x0).toBeLessThan(box.x1)
    expect(box.y0).toBeLessThan(box.y1)
    expect(point.x).toBeGreaterThan(box.x0)
    expect(point.x).toBeLessThan(box.x1)
    expect(point.y).toBeGreaterThan(box.y0)
    expect(point.y).toBeLessThan(box.y1)
  })

  it('부품의 상대 위치가 분해도와 맞는다', () => {
    const { nose, shellLeft, shellRight, engine, core } = ROCKET_MODULES
    expect(shellLeft.box.x1).toBeLessThan(core.box.x0)
    expect(core.box.x1).toBeLessThan(shellRight.box.x0)
    expect(nose.box.y1).toBeLessThan(core.box.y0)
    expect(core.box.y1).toBeLessThan(engine.box.y0)
    expect(Math.abs(nose.point.x - core.point.x)).toBeLessThan(0.01)
  })

  it('떨어져 보이는 프레임 번호가 원본 범위 안이다', () => {
    for (const id of ROCKET_MODULE_IDS) {
      const frame = ROCKET_MODULES[id].separatedFromFrame
      expect(frame).toBeGreaterThanOrEqual(1)
      expect(frame).toBeLessThanOrEqual(ROCKET_FRAME.count)
    }
  })
})

describe('휴대폰용 자르기 범위', () => {
  it('원본 494~1304px(폭 810px)이다', () => {
    expect(ROCKET_MOBILE_CROP.x0 * ROCKET_FRAME.width).toBeCloseTo(494, 6)
    expect(ROCKET_MOBILE_CROP.x1 * ROCKET_FRAME.width).toBeCloseTo(1304, 6)
  })

  it('분해도 전체(524~1273px)를 양쪽 여백과 함께 담는다', () => {
    const marginLeft = (ROCKET_EXPLODED_EXTENT.x0 - ROCKET_MOBILE_CROP.x0) * ROCKET_FRAME.width
    const marginRight = (ROCKET_MOBILE_CROP.x1 - ROCKET_EXPLODED_EXTENT.x1) * ROCKET_FRAME.width
    expect(marginLeft).toBeGreaterThanOrEqual(24)
    expect(marginRight).toBeGreaterThanOrEqual(24)
  })

  it.each(ROCKET_MODULE_IDS)('%s: 영역 전체가 자르기 범위 안에 있다', (id) => {
    const box = boxToMobileCrop(ROCKET_MODULES[id].box)
    expect(box.x0).toBeGreaterThan(0)
    expect(box.x1).toBeLessThan(1)
    const point = toMobileCrop(ROCKET_MODULES[id].point)
    expect(point.x).toBeGreaterThan(0)
    expect(point.x).toBeLessThan(1)
    expect(point.y).toBe(ROCKET_MODULES[id].point.y)
  })

  it('좌표 변환은 되돌릴 수 있다', () => {
    for (const id of ROCKET_MODULE_IDS) {
      const { point } = ROCKET_MODULES[id]
      const back = fromMobileCrop(toMobileCrop(point))
      expect(back.x).toBeCloseTo(point.x, 12)
      expect(back.y).toBeCloseTo(point.y, 12)
    }
    expect(toMobileCrop({ x: ROCKET_MOBILE_CROP.x0, y: 0.5 }).x).toBeCloseTo(0, 12)
    expect(toMobileCrop({ x: ROCKET_MOBILE_CROP.x1, y: 0.5 }).x).toBeCloseTo(1, 12)
  })

  it('안전 영역의 가로 범위는 자르기 범위와 같고 모듈 표시를 모두 담는다', () => {
    expect(ROCKET_SAFE_AREA.x0).toBe(ROCKET_MOBILE_CROP.x0)
    expect(ROCKET_SAFE_AREA.x1).toBe(ROCKET_MOBILE_CROP.x1)
    for (const id of ROCKET_MODULE_IDS) {
      const { point } = ROCKET_MODULES[id]
      expect(point.y).toBeGreaterThan(ROCKET_SAFE_AREA.y0)
      expect(point.y).toBeLessThan(ROCKET_SAFE_AREA.y1)
    }
  })
})

describe('프레임 번호와 진행도', () => {
  it('첫 프레임은 0, 마지막 프레임은 1이다', () => {
    expect(progressAtFrame(1)).toBe(0)
    expect(progressAtFrame(61)).toBe(0.5)
    expect(progressAtFrame(ROCKET_FRAME.count)).toBe(1)
    expect(progressAtFrame(999)).toBe(1)
    expect(progressAtFrame(-3)).toBe(0)
  })
})
