import { describe, expect, it } from 'vitest'
import {
  FRAME_SETS,
  MAX_CANVAS_PIXELS,
  backingScale,
  drawRect,
  frameIndexForProgress,
  frameUrl,
  loadOrder,
  nearestLoaded,
  pickVariant,
} from '@/components/rocket/sequence'

describe('진행도와 프레임', () => {
  it('0은 첫 프레임, 1은 마지막 프레임이다', () => {
    expect(frameIndexForProgress(0, 121)).toBe(0)
    expect(frameIndexForProgress(0.5, 121)).toBe(60)
    expect(frameIndexForProgress(1, 121)).toBe(120)
    expect(frameIndexForProgress(0.5, 61)).toBe(30)
  })

  it('범위를 벗어난 값은 양 끝으로 붙인다', () => {
    expect(frameIndexForProgress(-0.3, 121)).toBe(0)
    expect(frameIndexForProgress(1.7, 121)).toBe(120)
    expect(frameIndexForProgress(Number.NaN, 121)).toBe(0)
    expect(frameIndexForProgress(0.5, 1)).toBe(0)
  })

  it('sequenceEnd에서 마지막 프레임에 닿고 그 뒤로는 머문다', () => {
    expect(frameIndexForProgress(0.4, 121, 0.8)).toBe(60)
    expect(frameIndexForProgress(0.8, 121, 0.8)).toBe(120)
    expect(frameIndexForProgress(0.95, 121, 0.8)).toBe(120)
    // 잘못된 값은 1로 본다
    expect(frameIndexForProgress(0.5, 121, 0)).toBe(60)
    expect(frameIndexForProgress(0.5, 121, 3)).toBe(60)
  })
})

describe('가장 가까운 받은 프레임', () => {
  const frames = (count: number, loaded: number[]) => {
    const list = new Array<boolean | undefined>(count).fill(undefined)
    for (const index of loaded) list[index] = true
    return list
  }

  it('받은 프레임이면 그대로 쓴다', () => {
    expect(nearestLoaded(frames(10, [0, 4, 9]), 4)).toBe(4)
  })

  it('받지 못한 구간에서는 가까운 쪽을 고른다', () => {
    expect(nearestLoaded(frames(121, [0, 120]), 30)).toBe(0)
    expect(nearestLoaded(frames(121, [0, 120]), 97)).toBe(120)
    expect(nearestLoaded(frames(121, [0, 64, 120]), 70)).toBe(64)
  })

  it('거리가 같으면 앞쪽을 고른다', () => {
    expect(nearestLoaded(frames(121, [0, 120]), 60)).toBe(0)
  })

  it('받은 것이 없으면 -1이다', () => {
    expect(nearestLoaded(frames(121, []), 60)).toBe(-1)
    expect(nearestLoaded([], 0)).toBe(-1)
  })

  it('범위 밖 목표는 양 끝에서 찾는다', () => {
    expect(nearestLoaded(frames(10, [2, 7]), 99)).toBe(7)
    expect(nearestLoaded(frames(10, [2, 7]), -5)).toBe(2)
  })
})

describe('받는 순서', () => {
  it.each([1, 2, 3, 61, 121])('%i장을 빠짐없이 한 번씩 받는다', (count) => {
    const order = loadOrder(count)
    expect(order).toHaveLength(count)
    expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: count }, (_, i) => i))
  })

  it('첫 프레임, 마지막 프레임, 가운데 순으로 시작한다', () => {
    expect(loadOrder(121).slice(0, 5)).toEqual([0, 120, 64, 32, 96])
    expect(loadOrder(0)).toEqual([])
  })

  it('앞의 아홉 장만 받아도 어디서든 16프레임 안에 받은 프레임이 있다', () => {
    const count = 121
    const loaded = new Array<boolean | undefined>(count).fill(undefined)
    for (const index of loadOrder(count).slice(0, 9)) loaded[index] = true
    for (let target = 0; target < count; target += 1) {
      expect(Math.abs(nearestLoaded(loaded, target) - target)).toBeLessThanOrEqual(16)
    }
  })
})

describe('벌 고르기', () => {
  it('3:4보다 좁거나 같으면 휴대폰용, 넓으면 PC용이다', () => {
    expect(pickVariant(390, 844)).toBe('mobile')
    expect(pickVariant(360, 640)).toBe('mobile')
    expect(pickVariant(768, 1024)).toBe('mobile')
    expect(pickVariant(900, 1100)).toBe('pc')
    expect(pickVariant(1440, 900)).toBe('pc')
    expect(pickVariant(844, 390)).toBe('pc')
  })

  it('크기를 모르면 PC용이다', () => {
    expect(pickVariant(0, 0)).toBe('pc')
  })
})

describe('캔버스 배율', () => {
  it('기기 픽셀 비율을 따른다', () => {
    expect(backingScale(1440, 900, 1)).toBe(1)
    expect(backingScale(390, 844, 2)).toBe(2)
    expect(backingScale(390, 844, 3)).toBe(3)
  })

  it('1배보다 낮추지 않고 3배를 넘기지 않는다', () => {
    expect(backingScale(1440, 900, 0.5)).toBe(1)
    expect(backingScale(390, 844, 4)).toBe(3)
    expect(backingScale(390, 844, Number.NaN)).toBe(1)
  })

  it('픽셀 수가 상한을 넘으면 배율을 낮춘다', () => {
    const scale = backingScale(1920, 1080, 2)
    expect(scale).toBeGreaterThan(1)
    expect(scale).toBeLessThan(2)
    expect(1920 * 1080 * scale * scale).toBeCloseTo(MAX_CANVAS_PIXELS, 0)
    // 1배로도 상한을 넘는 큰 화면은 1배로 둔다
    expect(backingScale(3840, 2160, 1)).toBe(1)
  })
})

describe('그릴 자리', () => {
  const frame = { x: -80, y: 0, width: 1600, height: 900 }

  it('PC용은 프레임 자리를 그대로 채운다', () => {
    expect(drawRect(frame, FRAME_SETS.pc)).toEqual(frame)
  })

  it('휴대폰용은 잘라낸 가로 범위만큼만 차지한다', () => {
    // 폭 390px 화면: 자르기 범위(494~1304px)가 화면 폭을 꽉 채우도록 프레임이 놓인다.
    const width = (390 * 1920) / 810
    const rect = drawRect({ x: (-width * 494) / 1920, y: 162, width, height: 520 }, FRAME_SETS.mobile)
    expect(rect.x).toBeCloseTo(0, 9)
    expect(rect.width).toBeCloseTo(390, 9)
    expect(rect.y).toBe(162)
    expect(rect.height).toBe(520)
  })
})

describe('프레임 주소', () => {
  it('네 자리 번호와 판 번호를 붙인다', () => {
    expect(frameUrl('pc', 0)).toMatch(/^\/rocket\/pc\/0001\.webp\?v=[0-9a-f]{8}$/)
    expect(frameUrl('pc', 120)).toMatch(/^\/rocket\/pc\/0121\.webp\?v=/)
    expect(frameUrl('mobile', 60)).toMatch(/^\/rocket\/mobile\/0061\.webp\?v=/)
  })
})
