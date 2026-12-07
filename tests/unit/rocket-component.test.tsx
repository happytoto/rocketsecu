import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RocketMarker } from '@/components/rocket/RocketMarker'
import { RocketSequence } from '@/components/rocket/RocketSequence'
import { frameUrl } from '@/components/rocket/sequence'
import { ROCKET_MODULES, ROCKET_SAFE_AREA } from '@/content/rocket-map'

const attr = (url: string) => url.replaceAll('&', '&amp;')

describe('RocketSequence 서버 출력', () => {
  const html = renderToStaticMarkup(
    <RocketSequence
      scrollScreens={2}
      label="분해 장면"
      markers={
        <RocketMarker module="core">
          <span>코어 표시</span>
        </RocketMarker>
      }
    >
      <p>겹쳐 놓는 문구</p>
    </RocketSequence>,
  )
  const images = [...html.matchAll(/<img\b[^>]*>/g)].map((match) => match[0])
  const sources = [...html.matchAll(/<source\b[^>]*>/g)].map((match) => match[0])

  it('첫 프레임 그림이 스크립트 없이도 들어 있다', () => {
    const poster = images.find((image) => image.includes('data-rocket-poster'))
    expect(poster).toBeDefined()
    expect(poster).toContain(`src="${attr(frameUrl('pc', 0))}"`)
    expect(poster).toMatch(/fetchPriority="high"|fetchpriority="high"/)
    expect(sources.filter((source) => source.includes(attr(frameUrl('mobile', 0))))).toHaveLength(2)
    expect(html).toContain('media="(max-aspect-ratio: 3/4)"')
  })

  it('분해된 정지 그림은 움직임 줄이기 조건에서만 주소가 정해진다', () => {
    const exploded = images.find((image) => image.includes('data-rocket-still="exploded"'))
    expect(exploded).toBeDefined()
    expect(exploded).toContain('src="data:image/gif;base64,')
    const last = sources.filter(
      (source) => source.includes('/0121.webp') || source.includes('/0061.webp'),
    )
    expect(last).toHaveLength(2)
    for (const source of last) expect(source).toContain('(prefers-reduced-motion: reduce)')
    // 마지막 프레임 주소는 조건 없는 곳에 나오지 않는다
    expect(images.some((image) => image.includes('/0121.webp') || image.includes('/0061.webp'))).toBe(false)
  })

  it('첫 프레임과 마지막 프레임 말고는 프레임 주소가 없다', () => {
    const numbers = new Set([...html.matchAll(/\/rocket\/(pc|mobile)\/(\d{4})\.webp/g)].map((m) => `${m[1]}/${m[2]}`))
    expect([...numbers].sort()).toEqual(['mobile/0001', 'mobile/0061', 'pc/0001', 'pc/0121'])
  })

  it('캔버스와 정지 그림에 설명이 있다', () => {
    expect(html).toMatch(/<canvas[^>]*role="img"[^>]*aria-label="분해 장면"/)
    expect(html).toContain('alt="조립된 로켓"')
    expect(html).toMatch(/alt="분해된 로켓\./)
  })

  it('스크롤 길이와 안전 영역을 CSS 변수로 넘긴다', () => {
    expect(html).toContain('--rocket-scroll-screens:2')
    expect(html).toContain(`--rk-safe-x0:${ROCKET_SAFE_AREA.x0}`)
    expect(html).toContain(`--rk-safe-x1:${ROCKET_SAFE_AREA.x1}`)
    expect(html).toContain('--rk-safe-y0:0.03')
    expect(html).toContain('--rk-safe-y1:0.94')
    expect(html).toContain('--rk-frame-w:1920')
    expect(html).toContain('--rk-frame-h:1080')
  })

  it('표시는 모듈 좌표에 놓이고 문구는 그림보다 먼저 온다', () => {
    const { x, y } = ROCKET_MODULES.core.point
    expect(html).toContain(`left:${x * 100}%`)
    expect(html).toContain(`top:${y * 100}%`)
    expect(html).toContain('data-rocket-module="core"')
    expect(html.indexOf('겹쳐 놓는 문구')).toBeLessThan(html.indexOf('<canvas'))
    expect(html.indexOf('<canvas')).toBeLessThan(html.indexOf('코어 표시'))
  })

  it('스크롤을 막는 스타일을 넣지 않는다', () => {
    expect(html).not.toMatch(/overflow:\s*hidden/)
  })
})

describe('RocketMarker', () => {
  it('point를 주면 그 좌표를 쓴다', () => {
    const html = renderToStaticMarkup(<RocketMarker point={{ x: 0.25, y: 0.5 }}>표시</RocketMarker>)
    expect(html).toContain('left:25%')
    expect(html).toContain('top:50%')
  })

  it('좌표가 없으면 아무것도 그리지 않는다', () => {
    expect(renderToStaticMarkup(<RocketMarker>표시</RocketMarker>)).toBe('')
  })
})
