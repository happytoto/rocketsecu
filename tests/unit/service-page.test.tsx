import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import Page, { dynamicParams, generateMetadata, generateStaticParams } from '@/app/[service]/page'
import { ServicePage } from '@/components/service/ServicePage'
import { UNVERIFIED } from '@/content/schema'
import type { Product, Service } from '@/content/schema'
import { getContent, listContent } from '@/lib/content'

const services = await listContent('services')

async function productsOf(service: Service): Promise<Product[]> {
  const { pricing } = service.offer
  if (pricing.kind !== 'products') return []
  const products = await Promise.all(pricing.productIds.map((id) => getContent('products', id)))
  return products.filter((product): product is Product => product !== null)
}

const pages = await Promise.all(
  services.map(async (service) => ({
    id: service.id,
    service,
    html: renderToStaticMarkup(<ServicePage service={service} products={await productsOf(service)} />),
  })),
)

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const headings = (html: string, level: number) =>
  [...html.matchAll(new RegExp(`<h${level}\\b[^>]*>(.*?)</h${level}>`, 'g'))].map((match) => text(match[1]).trim())
const propsFor = (id: string) => ({ params: Promise.resolve({ service: id }), searchParams: Promise.resolve({}) })

describe('서비스 주소', () => {
  it('콘텐츠의 서비스 넷을 정적으로 만들고 그 밖의 주소는 받지 않는다', async () => {
    expect(dynamicParams).toBe(false)
    expect(await generateStaticParams()).toEqual([
      { service: 'cert' },
      { service: 'response' },
      { service: 'check' },
      { service: 'talent' },
    ])
  })

  it('서비스마다 제목과 설명이 다르다', async () => {
    const metadata = await Promise.all(services.map((service) => generateMetadata(propsFor(service.id))))
    expect(metadata.map((item) => item.title)).toEqual(['보안인증컨설팅', '해킹대응', '취약점점검', '기술인력'])
    expect(new Set(metadata.map((item) => item.description)).size).toBe(4)
    for (const [index, item] of metadata.entries()) {
      expect(item.description).toBe(services[index].seo.description)
    }
  })

  it('없는 서비스는 notFound로 넘긴다', async () => {
    await expect(Page(propsFor('no-such-service'))).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/)
    expect(await generateMetadata(propsFor('no-such-service'))).toEqual({})
  })

  it('주소에서 읽은 서비스로 화면을 그린다', async () => {
    const html = renderToStaticMarkup(await Page(propsFor('check')))
    expect(html).toContain('data-service="check"')
  })
})

describe.each(pages)('서비스 화면 $id', ({ service, html }) => {
  const body = text(html)

  it('main 하나, h1 하나', () => {
    expect(html.match(/<main\b/g)).toHaveLength(1)
    expect(headings(html, 1)).toEqual([service.motion.title])
  })

  it('칸 제목(h2)이 명세의 순서대로 있다', () => {
    const expected = [service.situations.title, service.process.title, service.offer.title, service.apply.title]
    if (service.extra) expected.push(service.extra.title)
    expect(headings(html, 2)).toEqual(expected)
  })

  it('칸마다 제목과 이어진 section이다', () => {
    const labelled = [...html.matchAll(/<section\b[^>]*aria-labelledby="([^"]+)"/g)].map((match) => match[1])
    const expected = ['service-title', 'situations-title', 'process-title', 'offer-title', 'apply-title']
    if (service.extra) expected.push('extra-title')
    expect(labelled).toEqual(expected)
    for (const id of expected) expect(html).toContain(`id="${id}"`)
  })

  it('신청 칸에 id="apply"가 하나 있고, 신청 버튼이 그리로 간다', () => {
    expect(html.match(/\bid="apply"/g)).toHaveLength(1)
    expect(html).toMatch(/<section id="apply"/)
    expect(service.motion.cta.href).toBe('#apply')
    expect(html).toContain(`href="#apply"`)
  })

  it('모션 칸: 모듈 그림, 설명, 라벨, 신청 버튼', () => {
    expect(html).toContain(`data-module="${service.module}"`)
    expect(html).toContain(`alt="${service.motion.posterAlt}"`)
    expect(html).toMatch(/<source media="\(max-width: 767px\)" srcSet="\/rocket\/mobile\/0061\.webp/)
    expect(html).toMatch(/<img [^>]*src="\/rocket\/pc\/0121\.webp/)
    for (const label of service.motion.labels) expect(html).toContain(`>${label}</span>`)
    expect(body).toContain(service.motion.cta.label)
    expect(body).toContain(service.summary)
  })

  it('이런 상황 셋, 진행 순서, 받는 것을 콘텐츠 그대로 적는다', () => {
    for (const item of [...service.situations.items, ...service.process.steps, ...service.offer.deliverables]) {
      expect(body).toContain(item.title)
      expect(body).toContain(item.body)
    }
    expect(html.match(/<ol\b/g)).toHaveLength(1)
    const steps = html.slice(html.indexOf('<ol'), html.indexOf('</ol>'))
    expect(steps.match(/<li\b/g)).toHaveLength(service.process.steps.length)
  })

  it('양식 정의에 있는 것을 모두 그린다', () => {
    for (const form of service.apply.forms) {
      expect(html).toContain(`data-form-kind="${form.kind}"`)
      expect(body).toContain(form.label)
      expect(body).toContain(form.notice)
      expect(body).toContain(form.submitLabel)
      expect(body).toContain(form.consent.purpose)
      expect(body).toContain(form.consent.items)
      for (const choice of form.choices) {
        expect(body).toContain(choice.label)
        for (const option of choice.options) expect(html).toContain(`value="${option}"`)
      }
      for (const item of form.checklist?.items ?? []) expect(body).toContain(item)
    }
    expect(html).toContain('href="/privacy"')
  })

  it('"확인 필요"를 화면에 내보이지 않는다', () => {
    expect(html).not.toContain(UNVERIFIED)
  })

  it('입력 칸마다 보이는 라벨이 있고 placeholder를 쓰지 않는다', () => {
    expect(html).not.toContain('placeholder=')
    const labelFor = new Set([...html.matchAll(/<label\b[^>]*\bfor="([^"]+)"/g)].map((match) => match[1]))
    const controls = [...html.matchAll(/<(?:input|textarea)\b[^>]*>/g)].map((match) => match[0])
    expect(controls.length).toBeGreaterThan(3)
    for (const control of controls) {
      const type = /\btype="([^"]+)"/.exec(control)?.[1] ?? 'textarea'
      if (type === 'radio' || type === 'checkbox') continue // label 안에 들어 있다
      const id = /\bid="([^"]+)"/.exec(control)?.[1]
      expect(id, control).toBeDefined()
      expect(labelFor.has(id!), control).toBe(true)
      if (type !== 'datetime-local') {
        expect(control, control).toMatch(/\bautoComplete="[a-z-]+"|\bautocomplete="[a-z-]+"/)
        expect(control, control).toMatch(/\binputMode="[a-z]+"|\binputmode="[a-z]+"/)
      }
    }
  })
})

describe('서비스마다 다른 것', () => {
  const page = (id: string) => pages.find((item) => item.id === id)!

  it('네 화면의 큰 그림이 서로 다른 곳을 보여준다', () => {
    const windows = pages.map(({ html }) => /<figure\b[^>]*style="([^"]+)"/.exec(html)?.[1])
    expect(new Set(windows).size).toBe(4)
    expect(new Set(pages.map(({ service }) => service.module)).size).toBe(4)
  })

  it('긴급 접수 색(--alert)은 해킹대응의 신청 버튼, 제출 버튼, 양식 이름표에만 쓴다', () => {
    const alertCount = (html: string) => (html.match(/class="[^"]*alert[^"]*"/g) ?? []).length
    expect(alertCount(page('response').html)).toBe(3)
    for (const id of ['cert', 'check', 'talent']) expect(alertCount(page(id).html), id).toBe(0)
  })

  it('해킹대응에만 신고 기한 계산기가 있고, 규칙과 근거는 콘텐츠 그대로다', () => {
    const { html, service } = page('response')
    const body = text(html)
    if (service.extra?.kind !== 'deadlineCalculator') throw new Error('계산기 콘텐츠가 없다')
    expect(html.match(/type="datetime-local"/g)).toHaveLength(service.extra.rules.length)
    for (const rule of service.extra.rules) {
      expect(html).toContain(`data-rule="${rule.id}"`)
      for (const value of [rule.title, rule.startLabel, rule.scope, ...rule.conditions, ...rule.details, ...rule.laws]) {
        expect(body).toContain(value)
      }
      expect(html).toContain(`href="${rule.channel.href}"`)
      expect(body).toContain(`${rule.hours} 시간`)
    }
    expect(body).toContain(service.extra.disclaimer)
    expect(body).toContain('한국 시각')
    // 화면에 나오는 법 조문은 콘텐츠에 적힌 것뿐이다.
    const cited = body.match(/[가-힣 ]+법(?: 시행령)? 제\d+조(?:의\d+)?/g) ?? []
    const allowed = service.extra.rules.flatMap((rule) => rule.laws)
    for (const law of cited) expect(allowed.some((item) => law.trim().endsWith(item)), law).toBe(true)
    for (const id of ['cert', 'check', 'talent']) expect(page(id).html).not.toContain('datetime-local')
  })

  it('기술인력에만 직무 네 영역이 있고, 양식 둘을 라디오로 고른다', () => {
    const { html, service } = page('talent')
    const body = text(html)
    if (service.extra?.kind !== 'roles') throw new Error('직무 콘텐츠가 없다')
    for (const role of service.extra.items) {
      expect(body).toContain(role.title)
      expect(body).toContain(role.body)
      for (const skill of role.skills) expect(body).toContain(skill)
    }
    expect(html).toMatch(/<fieldset [^>]*role="radiogroup"[^>]*aria-labelledby="apply-title"[^>]*aria-describedby="apply-lead"/)
    expect(html).toContain('value="staffing"')
    expect(html).toContain('value="expert"')
    // 고르기 전에는 두 양식 모두 숨겨져 있다.
    expect(html.match(/<div [^>]*hidden=""[^>]*data-apply-form="(staffing|expert)"/g)).toHaveLength(2)
    expect(html).not.toContain('role="tab"')
  })

  it('양식이 하나인 서비스는 고르는 단계 없이 바로 양식을 보여준다', () => {
    for (const id of ['cert', 'check', 'response']) {
      expect(page(id).html).not.toContain('data-apply-form=')
      expect(page(id).html.match(/<form\b/g)).toHaveLength(1)
    }
  })
})
