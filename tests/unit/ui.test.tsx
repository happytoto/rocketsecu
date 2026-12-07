import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { parseTokens } from '@/app/dev/ui/read-tokens'
import { Button, Container, Label, Panel, SectionTitle } from '@/components/ui'

const render = renderToStaticMarkup

describe('버튼', () => {
  it('href가 없으면 type="button"인 button이다', () => {
    const html = render(<Button>신청하기</Button>)
    expect(html).toMatch(/^<button type="button" class="[^"]*button[^"]*primary[^"]*md[^"]*">신청하기<\/button>$/)
  })

  it('href가 있으면 링크다', () => {
    const html = render(
      <Button href="/cert#apply" variant="ghost" size="lg">
        요금 보기
      </Button>,
    )
    expect(html).toMatch(/^<a [^>]*href="\/cert#apply"[^>]*>요금 보기<\/a>$/)
    expect(html).toMatch(/class="[^"]*ghost[^"]*lg[^"]*"/)
    expect(html).not.toContain('type="button"')
  })

  it('type과 disabled를 넘길 수 있다', () => {
    const html = render(
      <Button type="submit" disabled variant="alert">
        긴급 접수
      </Button>,
    )
    expect(html).toContain('type="submit"')
    expect(html).toContain('disabled=""')
    expect(html).toMatch(/class="[^"]*alert/)
  })

  it('밖에서 준 class를 더한다', () => {
    expect(render(<Button className="extra">신청</Button>)).toMatch(/class="[^"]* extra"/)
  })
})

describe('패널', () => {
  it('기본은 div이고 as로 요소를 바꾼다', () => {
    expect(render(<Panel>내용</Panel>)).toMatch(/^<div class="[^"]*panel[^"]*">내용<\/div>$/)
    expect(render(<Panel as="li">내용</Panel>)).toMatch(/^<li /)
  })

  it('tone에 따라 class가 붙는다', () => {
    expect(render(<Panel>내용</Panel>)).not.toMatch(/core|veil/)
    expect(render(<Panel tone="core">내용</Panel>)).toMatch(/class="[^"]*core/)
    expect(render(<Panel tone="veil">내용</Panel>)).toMatch(/class="[^"]*veil/)
  })

  it('aria 속성을 넘긴다', () => {
    expect(render(<Panel aria-label="요금">내용</Panel>)).toContain('aria-label="요금"')
  })
})

describe('라벨', () => {
  it('기본은 보조 글자색 span이다', () => {
    expect(render(<Label>STEP 1</Label>)).toMatch(/^<span class="[^"]*label[^"]*dim[^"]*">STEP 1<\/span>$/)
  })

  it('색과 지시선을 고른다', () => {
    const html = render(
      <Label tone="core" leader as="p">
        CORE
      </Label>,
    )
    expect(html).toMatch(/^<p class="[^"]*core[^"]*leader[^"]*">CORE<\/p>$/)
    expect(render(<Label>STEP 1</Label>)).not.toContain('leader')
  })
})

describe('칸 제목', () => {
  it('제목만 주면 h2 하나다', () => {
    const html = render(<SectionTitle title="진행 순서" />)
    expect(html).toMatch(/<h2 class="[^"]*">진행 순서<\/h2>/)
    expect(html).not.toContain('<p')
  })

  it('라벨, 제목, 한두 문장 순서로 그린다', () => {
    const html = render(
      <SectionTitle level={3} id="steps" label="하단 엔진" title="진행 순서" lead="접수부터 완료까지." />,
    )
    expect(html).toMatch(/<h3 id="steps"/)
    expect(html.indexOf('하단 엔진')).toBeLessThan(html.indexOf('진행 순서'))
    expect(html.indexOf('진행 순서')).toBeLessThan(html.indexOf('접수부터 완료까지.'))
    expect(html).toMatch(/<p class="[^"]*leader[^"]*">하단 엔진<\/p>/)
  })
})

describe('본문 폭', () => {
  it('page와 text를 class로 가른다', () => {
    expect(render(<Container>내용</Container>)).toMatch(/^<div class="[^"]*container[^"]*">내용<\/div>$/)
    expect(render(<Container>내용</Container>)).not.toMatch(/text/)
    expect(render(<Container size="text">내용</Container>)).toMatch(/class="[^"]*container[^"]* [^"]*text/)
  })

  it('요소와 aria 속성을 넘긴다', () => {
    expect(render(<Container as="section" aria-labelledby="t">내용</Container>)).toMatch(
      /^<section aria-labelledby="t" /,
    )
  })
})

describe('parseTokens', () => {
  it('선언을 순서대로 읽고 주석과 줄바꿈을 정리한다', () => {
    const css = ':root {\n  --a: #fff; /* 설명 */\n  --b: linear-gradient(\n    90deg,\n    var(--a)\n  );\n}'
    expect(parseTokens(css)).toEqual([
      { name: '--a', value: '#fff' },
      { name: '--b', value: 'linear-gradient( 90deg, var(--a) )' },
    ])
  })

  it('같은 이름이 또 나오면 첫 값을 남긴다', () => {
    expect(parseTokens(':root{--g: 20px;} @media (min-width: 768px){:root{--g: 40px;}}')).toEqual([
      { name: '--g', value: '20px' },
    ])
  })
})
