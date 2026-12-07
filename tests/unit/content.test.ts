import { readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  COLLECTIONS,
  CORE_FUNCTIONS,
  FORM_KINDS,
  SERVICE_MODULES,
  UNVERIFIED,
  collections,
  docSchema,
  priceTotal,
  productSchema,
  serviceSchema,
  siteSchema,
  type Collection,
  type Doc,
  type Product,
  type Service,
  type Site,
} from '@/content/schema'
import { seed } from '@/content/seed'
import { getContent, listContent } from '@/lib/content'

const seedDir = path.resolve(import.meta.dirname, '../../content/seed')

function filesOnDisk(collection: Collection): string[] {
  return readdirSync(path.join(seedDir, collection))
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.replace(/\.json$/, ''))
    .sort()
}

/** 값 안의 모든 문자열을 경로와 함께 모은다. */
function strings(value: unknown, trail = ''): Array<{ at: string; text: string }> {
  if (typeof value === 'string') return [{ at: trail, text: value }]
  if (Array.isArray(value)) return value.flatMap((item, index) => strings(item, `${trail}[${index}]`))
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) => strings(item, trail ? `${trail}.${key}` : key))
  }
  return []
}

/** 값 안의 모든 href와 마크다운 링크 주소를 모은다. */
function hrefs(value: unknown): string[] {
  const found: string[] = []
  for (const { at, text } of strings(value)) {
    if (at.endsWith('href')) found.push(text)
    for (const match of text.matchAll(/\]\(\s*([^)\s]+)/g)) found.push(match[1])
  }
  return found
}

async function loadAll() {
  const site = (await getContent('site', 'main')) as Site
  const services = await listContent('services')
  const products = await listContent('products')
  const docs = await listContent('docs')
  return { site, services, products, docs }
}

describe('시드 파일과 등록', () => {
  it('컬렉션 폴더가 스키마의 컬렉션과 같다', () => {
    const folders = readdirSync(seedDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
    expect(folders).toEqual([...COLLECTIONS].sort())
  })

  it.each(COLLECTIONS)('%s: 폴더의 파일이 빠짐없이 등록돼 있다', (collection) => {
    expect(Object.keys(seed[collection]).sort()).toEqual(filesOnDisk(collection))
  })

  it('시드 전부가 스키마를 통과하고 id가 파일 이름과 같다', () => {
    const failures: string[] = []
    let count = 0
    for (const collection of COLLECTIONS) {
      for (const [id, raw] of Object.entries(seed[collection])) {
        count += 1
        const result = collections[collection].safeParse(raw)
        if (!result.success) {
          failures.push(`${collection}/${id}: ${result.error.issues.map((issue) => `${issue.path.join('.')} ${issue.message}`).join('; ')}`)
        } else if (result.data.id !== id) {
          failures.push(`${collection}/${id}: id가 "${result.data.id}"`)
        }
      }
    }
    expect(failures).toEqual([])
    expect(count).toBeGreaterThanOrEqual(14)
  })
})

describe('getContent, listContent', () => {
  it('문서를 읽는다', async () => {
    const site = await getContent('site', 'main')
    expect(site?.brand.name).toBe('로켓시큐')
    const cert = await getContent('services', 'cert')
    expect(cert?.name).toBe('보안인증컨설팅')
  })

  it('없는 문서는 null이다', async () => {
    expect(await getContent('services', 'nope')).toBeNull()
    expect(await getContent('docs', 'constructor')).toBeNull()
    expect(await getContent('docs', '__proto__')).toBeNull()
    expect(await getContent('site', 'toString')).toBeNull()
  })

  it('서비스와 상품은 order 순서로 나온다', async () => {
    const services = await listContent('services')
    expect(services.map((service) => service.id)).toEqual(['cert', 'response', 'check', 'talent'])
    const products = await listContent('products')
    expect(products.map((product) => product.id)).toEqual(['response-triage', 'response-monthly', 'response-annual'])
  })

  it('문서는 id 순서로 나온다', async () => {
    const ids = (await listContent('docs')).map((doc) => doc.id)
    expect(ids).toEqual([...ids].sort((a, b) => a.localeCompare(b)))
    expect(ids).toEqual(expect.arrayContaining(['terms', 'privacy']))
  })

  it('읽을 때마다 새 객체를 준다(한쪽에서 고쳐도 다른 쪽에 번지지 않는다)', async () => {
    const first = (await getContent('site', 'main')) as Site
    first.brand.name = '바뀜'
    const second = (await getContent('site', 'main')) as Site
    expect(second.brand.name).toBe('로켓시큐')
  })
})

describe('문서 사이의 참조', () => {
  it('첫 화면 모듈 넷이 서비스의 모듈 지정과 같다', async () => {
    const { site, services } = await loadAll()
    for (const item of site.home.modules) {
      const service = services.find((candidate) => candidate.id === item.service)
      expect(service, `서비스 ${item.service}`).toBeDefined()
      expect(service?.module).toBe(item.module)
    }
    expect(site.home.modules.map((item) => item.module).sort()).toEqual([...SERVICE_MODULES].sort())
  })

  it('서비스마다 모듈이 겹치지 않는다', async () => {
    const { services } = await loadAll()
    const modules = services.map((service) => service.module)
    expect(new Set(modules).size).toBe(modules.length)
  })

  it('요금표가 가리키는 상품이 있고 그 서비스의 상품이다', async () => {
    const { services, products } = await loadAll()
    for (const service of services) {
      if (service.offer.pricing.kind !== 'products') continue
      for (const productId of service.offer.pricing.productIds) {
        const product = products.find((candidate) => candidate.id === productId)
        expect(product, `상품 ${productId}`).toBeDefined()
        expect(product?.service).toBe(service.id)
      }
    }
    for (const product of products) {
      expect(services.some((service) => service.id === product.service), `상품 ${product.id}의 서비스`).toBe(true)
    }
  })

  it('문서의 관련 서비스가 있다', async () => {
    const { services, docs } = await loadAll()
    for (const doc of docs) {
      if (doc.service === undefined) continue
      expect(services.some((service) => service.id === doc.service), `문서 ${doc.id}의 서비스`).toBe(true)
    }
  })

  it('사이트 안 링크가 모두 있는 주소를 가리킨다', async () => {
    const all = await loadAll()
    const legal = new Set(['terms', 'privacy'])
    // 첫 화면과 문서 목록(/docs)은 콘텐츠 문서 없이 있는 주소다.
    const routes = new Set<string>(['/', '/docs'])
    for (const service of all.services) routes.add(`/${service.id}`)
    for (const doc of all.docs) routes.add(legal.has(doc.id) ? `/${doc.id}` : `/docs/${doc.id}`)

    const broken = hrefs(all)
      .filter((href) => href.startsWith('/'))
      .filter((href) => !routes.has(href.split('#')[0]))
    expect(broken).toEqual([])
  })

  it('화면 안 이동(#apply)은 신청 칸만 가리킨다', async () => {
    const all = await loadAll()
    const anchors = hrefs(all)
      .filter((href) => href.includes('#'))
      .map((href) => href.split('#')[1])
    expect(anchors.length).toBeGreaterThan(0)
    expect(new Set(anchors)).toEqual(new Set(['apply']))
  })
})

describe('SPEC이 정한 내용', () => {
  it('서비스 넷과 로켓 모듈 대응(SPEC 2절)', async () => {
    const { services } = await loadAll()
    const mapping = Object.fromEntries(services.map((service) => [service.id, service.module]))
    expect(mapping).toEqual({ check: 'nose', cert: 'shellLeft', response: 'shellRight', talent: 'engine' })
  })

  it('서비스마다 신청 양식 종류가 정해져 있다', async () => {
    const { services, site } = await loadAll()
    const kinds = Object.fromEntries(services.map((service) => [service.id, service.apply.forms.map((form) => form.kind)]))
    expect(kinds).toEqual({
      cert: ['inquiry'],
      response: ['emergency'],
      check: ['inquiry'],
      talent: ['staffing', 'expert'],
    })
    expect(site.home.closing.form.kind).toBe('inquiry')
    const used = new Set([...Object.values(kinds).flat(), site.home.closing.form.kind])
    expect([...used].sort()).toEqual([...FORM_KINDS].sort())
  })

  it('선택 칸: 해킹대응은 신고 시한 계산기, 기술인력은 직무 네 영역', async () => {
    const { services } = await loadAll()
    const extras = Object.fromEntries(services.map((service) => [service.id, service.extra?.kind]))
    expect(extras).toEqual({
      cert: undefined,
      response: 'deadlineCalculator',
      check: undefined,
      talent: 'roles',
    })
  })

  it('신고 시한은 기존 사이트에 있던 24시간과 72시간뿐이다', async () => {
    const response = (await getContent('services', 'response')) as Service
    if (response.extra?.kind !== 'deadlineCalculator') throw new Error('계산기가 없다')
    expect(response.extra.rules.map((rule) => [rule.id, rule.hours])).toEqual([
      ['incident', 24],
      ['privacy', 72],
    ])
  })

  it('첫 화면: 코어의 공통 기능 넷', async () => {
    const { site } = await loadAll()
    expect(site.home.core.items.map((item) => item.key).sort()).toEqual([...CORE_FUNCTIONS].sort())
  })

  it('메뉴 항목은 site 문서에 없다: 서비스 문서가 메뉴다', async () => {
    const { site, services } = await loadAll()
    expect(Object.keys(site.nav).sort()).toEqual(['cta', 'label'])
    expect(site.nav.cta.href).toBe('/#apply')
    // 하단 묶음에도 서비스 주소를 따로 적지 않는다(서비스 묶음은 서비스 문서에서 만든다).
    const footerHrefs = site.footer.groups.flatMap((group) => group.links.map((link) => link.href))
    for (const service of services) expect(footerHrefs).not.toContain(`/${service.id}`)
    expect(footerHrefs).toEqual(['/docs', '/terms', '/privacy'])
  })

  it('긴급 접수 바: 앞머리와 나머지를 이어 읽으면 한 문장이고 해킹대응 신청 칸으로 간다', async () => {
    const { site } = await loadAll()
    const { label, title, text, cta } = site.emergencyBar
    expect(label.length).toBeGreaterThan(0)
    expect(`${title} ${text}`).toMatch(/^해킹이 의심되면 .+접수하세요\.$/)
    expect(cta.href).toBe('/response#apply')
    // 응답 시간 같은 확인되지 않은 수치를 적지 않는다.
    expect(`${label} ${title} ${text} ${cta.label}`).not.toMatch(/\d/)
  })

  it('첫 화면 신청 칸: 문의 양식이 주인공이고 긴급 접수는 해킹대응 신청 칸으로 간다', async () => {
    const { site } = await loadAll()
    const { closing } = site.home
    expect(closing.form.kind).toBe('inquiry')
    expect(closing.direct.title.length).toBeGreaterThan(0)
    expect(closing.emergency.href).toBe('/response#apply')
    // 안내 문장은 양식이 바로 아래 있다는 것을 전제로 한다.
    expect(closing.lead).toContain('적어 주시면')
  })

  it('해킹대응 요금 안내는 금액이 화면에 있든 없든 맞는 문장이다', async () => {
    const { services, products } = await loadAll()
    const response = services.find((service) => service.id === 'response') as Service
    expect(response.offer.pricing.kind).toBe('products')
    // 금액과 공급가·부가세 구분은 상품 줄이 직접 보여준다. 상품이 확인 전으로 돌아가 금액이 빠져도
    // 틀린 말이 되지 않게, 안내 문장은 금액을 보여준다는 전제의 말을 쓰지 않는다.
    expect(products.filter((product) => product.service === 'response')).toHaveLength(3)
    expect(response.offer.pricing.note).not.toMatch(/표시합니다|공급가|부가세|요금표/)
  })

  it('사업자 정보는 전부 "확인 필요"다', async () => {
    const { site } = await loadAll()
    const values = Object.values(site.business)
    expect(values.length).toBe(8)
    expect(values.every((value) => value === UNVERIFIED)).toBe(true)
  })

  it('해킹대응 상품 셋의 금액과 확인 상태', async () => {
    const { products } = await loadAll()
    const rows = products.map((product) => [
      product.id,
      product.cycle,
      product.price.supply,
      product.price.tax,
      priceTotal(product.price),
      product.verified,
    ])
    expect(rows).toEqual([
      ['response-triage', 'once', 1_980_000, 198_000, 2_178_000, true],
      ['response-monthly', 'month', 6_000_000, 600_000, 6_600_000, true],
      ['response-annual', 'year', 72_000_000, 7_200_000, 79_200_000, true],
    ])
    // 금액은 사용자가 확정했다. 메모에는 확정 날짜와 근거를 남긴다.
    expect(products.every((product) => product.memo !== undefined && product.memo.includes('확정'))).toBe(true)
  })

  it('견적형 서비스(인증컨설팅, 취약점점검, 기술인력)에는 금액이 없다', async () => {
    const { services, products } = await loadAll()
    for (const id of ['cert', 'check', 'talent']) {
      const service = services.find((candidate) => candidate.id === id) as Service
      expect(service.offer.pricing.kind).toBe('quote')
      const priced = strings(service).filter(({ text }) => /\d[\d,]*\s*(?:만\s*)?원/.test(text))
      expect(priced, `${id}에 금액 표기`).toEqual([])
      expect(products.some((product) => product.service === id)).toBe(false)
    }
  })

  it('약관과 처리방침에는 버전과 시행일 자리가 있고 확인할 것이 적혀 있다', async () => {
    for (const id of ['terms', 'privacy']) {
      const doc = (await getContent('docs', id)) as Doc
      expect(doc.category).toBe('legal')
      expect(doc.version).toMatch(/^\d{4}-\d{2}-\d{2}/)
      expect(doc.effectiveDate).toBe(UNVERIFIED)
      expect(doc.pending?.length ?? 0).toBeGreaterThan(0)
      expect(doc.body).toContain(UNVERIFIED)
    }
  })

  it('가이드가 서비스에 묶여 있다', async () => {
    const { docs } = await loadAll()
    const guides = docs.filter((doc) => doc.category === 'guide')
    expect(guides.length).toBeGreaterThanOrEqual(3)
    expect(guides.every((doc) => doc.service !== undefined)).toBe(true)
  })
})

describe('스키마가 막는 것', () => {
  const doc = seed.docs.ransomware as Doc
  const site = seed.site.main as Site
  const service = seed.services.response as Service
  const product = seed.products['response-triage'] as Product

  it('본문의 원시 HTML', () => {
    expect(docSchema.safeParse({ ...doc, body: '안내\n\n<script>alert(1)</script>' }).success).toBe(false)
    expect(docSchema.safeParse({ ...doc, body: '안내 <b>굵게</b>' }).success).toBe(false)
    expect(docSchema.safeParse({ ...doc, body: '안내 <!-- 메모 -->' }).success).toBe(false)
  })

  it('허용하지 않는 링크 주소', () => {
    expect(docSchema.safeParse({ ...doc, body: '[눌러](javascript:alert(1))' }).success).toBe(false)
    expect(docSchema.safeParse({ ...doc, body: '[눌러](http://example.com)' }).success).toBe(false)
    expect(docSchema.safeParse({ ...doc, body: '[눌러](//example.com)' }).success).toBe(false)
    expect(docSchema.safeParse({ ...doc, body: '[눌러](https://example.com) [안](/cert#apply)' }).success).toBe(true)
    const nav = { ...site.nav, cta: { label: '신청', href: 'javascript:alert(1)' } }
    expect(siteSchema.safeParse({ ...site, nav }).success).toBe(false)
  })

  it('site 문서에 메뉴 항목을 따로 적는 것, 긴급 접수 바와 신청 칸의 빠진 칸', () => {
    expect(siteSchema.safeParse(site).success).toBe(true)
    const items = [{ label: '보안인증컨설팅', href: '/cert' }]
    expect(siteSchema.safeParse({ ...site, nav: { ...site.nav, items } }).success).toBe(false)
    expect(siteSchema.safeParse({ ...site, nav: { cta: site.nav.cta } }).success).toBe(false)
    for (const key of ['label', 'title', 'text'] as const) {
      const bar: Partial<Site['emergencyBar']> = { ...site.emergencyBar }
      delete bar[key]
      expect(siteSchema.safeParse({ ...site, emergencyBar: bar }).success, key).toBe(false)
    }
    const closing: Partial<Site['home']['closing']> = { ...site.home.closing }
    delete closing.direct
    expect(siteSchema.safeParse({ ...site, home: { ...site.home, closing } }).success).toBe(false)
    const longTitle = { ...site.emergencyBar, title: '가'.repeat(21) }
    expect(siteSchema.safeParse({ ...site, emergencyBar: longTitle }).success).toBe(false)
  })

  it('모르는 필드', () => {
    expect(siteSchema.safeParse({ ...site, extraField: 1 }).success).toBe(false)
    expect(productSchema.safeParse({ ...product, amount: 1 }).success).toBe(false)
  })

  it('버전 없는 약관', () => {
    const terms = { ...(seed.docs.terms as Doc) }
    delete terms.version
    expect(docSchema.safeParse(terms).success).toBe(false)
    const guide = { ...doc }
    delete guide.version
    expect(docSchema.safeParse(guide).success).toBe(true)
  })

  it('상황이 셋이 아니거나 순서가 다섯 단계인 서비스', () => {
    const fewer = { ...service.situations, items: service.situations.items.slice(0, 2) }
    expect(serviceSchema.safeParse({ ...service, situations: fewer }).success).toBe(false)
    const longer = { ...service.process, steps: [...service.process.steps, service.process.steps[0]] }
    expect(serviceSchema.safeParse({ ...service, process: longer }).success).toBe(false)
  })

  it('없는 모듈, 없는 양식 종류', () => {
    expect(serviceSchema.safeParse({ ...service, module: 'core' }).success).toBe(false)
    const forms = [{ ...service.apply.forms[0], kind: 'newsletter' }]
    expect(serviceSchema.safeParse({ ...service, apply: { ...service.apply, forms } }).success).toBe(false)
  })

  it('같은 모듈을 두 번 쓴 첫 화면', () => {
    const modules = site.home.modules.map((item, index) => (index === 1 ? { ...item, module: 'nose' } : item))
    expect(siteSchema.safeParse({ ...site, home: { ...site.home, modules } }).success).toBe(false)
  })

  it('소수 금액, 0 이하 버전', () => {
    expect(productSchema.safeParse({ ...product, price: { supply: 990000.5, tax: 99000 } }).success).toBe(false)
    expect(productSchema.safeParse({ ...product, version: 0 }).success).toBe(false)
  })

  it('앞뒤 공백이나 줄바꿈이 든 한 줄 문구', () => {
    expect(productSchema.safeParse({ ...product, name: ' 초동 대응 패스' }).success).toBe(false)
    expect(productSchema.safeParse({ ...product, name: '초동\n대응 패스' }).success).toBe(false)
  })
})
