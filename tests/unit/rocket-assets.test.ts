import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import manifest from '@/components/rocket/manifest.json'
import { FRAME_SETS } from '@/components/rocket/sequence'
import { ROCKET_SAFE_AREA } from '@/content/rocket-map'
import { ROCKET_BUILD, frameCount } from '@/scripts/build-rocket.mjs'

const root = path.resolve(import.meta.dirname, '../..')
const variants = ['pc', 'mobile'] as const

/** 손실 WebP(VP8) 머리말에서 크기를 읽는다. */
function webpSize(file: string) {
  const data = readFileSync(file)
  expect(data.subarray(0, 4).toString('ascii')).toBe('RIFF')
  expect(data.subarray(8, 16).toString('ascii')).toBe('WEBPVP8 ')
  expect([data[23], data[24], data[25]]).toEqual([0x9d, 0x01, 0x2a])
  return { width: data.readUInt16LE(26) & 0x3fff, height: data.readUInt16LE(28) & 0x3fff }
}

describe('로켓 프레임 파일', () => {
  it('manifest가 만드는 기준(build-rocket.mjs)과 같다', () => {
    expect(manifest.source).toEqual({
      count: ROCKET_BUILD.source.count,
      width: ROCKET_BUILD.source.width,
      height: ROCKET_BUILD.source.height,
    })
    expect(manifest.quality).toBe(ROCKET_BUILD.quality)
    for (const variant of variants) {
      const built = manifest.sets[variant]
      const config = ROCKET_BUILD.sets[variant]
      expect(built.path).toBe(`/${path.posix.relative('public', config.dir)}`)
      expect(built.count).toBe(frameCount(variant))
      expect(built.width).toBe(config.width)
      expect(built.height).toBe(config.height)
      expect(built.step).toBe(config.step)
      expect(built.cropX).toBe(config.crop.x)
      expect(built.cropWidth).toBe(config.crop.width)
    }
  })

  it('PC용은 121장, 휴대폰용은 61장이고 둘 다 첫 프레임과 마지막 프레임을 담는다', () => {
    expect(manifest.sets.pc.count).toBe(121)
    expect(manifest.sets.mobile.count).toBe(61)
    for (const variant of variants) {
      const { count, step } = manifest.sets[variant]
      expect((count - 1) * step + 1).toBe(manifest.source.count)
    }
  })

  it.each(variants)('%s: 파일 수, 용량, 크기가 manifest와 같다', (variant) => {
    const set = manifest.sets[variant]
    const dir = path.join(root, 'public', set.path)
    const files = readdirSync(dir).sort()
    expect(files).toEqual(
      Array.from({ length: set.count }, (_, index) => `${String(index + 1).padStart(4, '0')}.webp`),
    )
    const bytes = files.reduce((sum, file) => sum + statSync(path.join(dir, file)).size, 0)
    expect(bytes).toBe(set.bytes)
    for (const file of [files[0], files[Math.floor(files.length / 2)], files[files.length - 1]]) {
      expect(webpSize(path.join(dir, file))).toEqual({ width: set.width, height: set.height })
    }
  })

  it('용량이 원본 JPEG(약 8.3MB)보다 작다', () => {
    expect(manifest.sets.pc.bytes).toBeLessThan(4_000_000)
    expect(manifest.sets.mobile.bytes).toBeLessThan(2_000_000)
  })

  it('휴대폰용은 잘라낸 범위와 비율이 같다(늘이거나 줄이지 않는다)', () => {
    const { width, height, cropWidth } = manifest.sets.mobile
    expect(width / height).toBeCloseTo(cropWidth / manifest.source.height, 6)
    expect(FRAME_SETS.mobile.cropX1 - FRAME_SETS.mobile.cropX0).toBeCloseTo(cropWidth / manifest.source.width, 12)
    expect(FRAME_SETS.pc.cropX0).toBe(0)
    expect(FRAME_SETS.pc.cropX1).toBe(1)
  })

  it('원본 프레임이 그대로 있다', () => {
    const dir = path.join(root, ROCKET_BUILD.source.dir)
    expect(existsSync(path.join(dir, 'frame_0001.jpg'))).toBe(true)
    expect(existsSync(path.join(dir, 'frame_0121.jpg'))).toBe(true)
  })
})

describe('배치 CSS', () => {
  const css = readFileSync(path.join(root, 'components/rocket/RocketSequence.module.css'), 'utf8')

  it('CSS에 직접 적은 비율이 자르기 범위와 안전 영역에서 나온 값이다', () => {
    const { cropWidth } = manifest.sets.mobile
    // 휴대폰용 자르기 범위의 비율
    expect(cropWidth / manifest.source.height).toBe(3 / 4)
    expect(css).toContain('@media (max-aspect-ratio: 3 / 4)')
    expect(css).toContain('@container (max-aspect-ratio: 3 / 4)')
    expect(css).toContain('aspect-ratio: 3 / 4;')
    // 좌우가 남기 시작하는 비율: 16 / (9 x 안전 영역 세로 비율)
    const safeHeight = 9 * (ROCKET_SAFE_AREA.y1 - ROCKET_SAFE_AREA.y0)
    expect(safeHeight).toBeCloseTo(8.19, 10)
    expect(css.match(/@container \(min-aspect-ratio: 16 \/ 8\.19\)/g)).toHaveLength(2)
  })

  it('스크롤을 막는 overflow: hidden을 쓰지 않는다', () => {
    expect(css).not.toMatch(/overflow(-[xy])?:\s*hidden/)
  })

  it('움직임 줄이기에서 캔버스를 숨기고 스크롤 구간을 없앤다', () => {
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(reduced).toMatch(/\.track\s*\{\s*height:\s*auto;/)
    expect(reduced).toMatch(/\.poster,\s*\.canvas\s*\{\s*display:\s*none;/)
    expect(reduced).toMatch(/\.exploded\s*\{\s*display:\s*block;/)
  })
})
