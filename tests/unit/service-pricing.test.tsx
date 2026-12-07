import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Offer } from '@/components/service/Offer'
import { formatWon, priceView, shown } from '@/components/service/pricing'
import { UNVERIFIED } from '@/content/schema'
import type { Product, Service } from '@/content/schema'
import { getContent } from '@/lib/content'

const triage = (await getContent('products', 'response-triage'))!
const monthly = (await getContent('products', 'response-monthly'))!
const response = (await getContent('services', 'response'))!
const cert = (await getContent('services', 'cert'))!

const verified = (product: Product): Product => ({ ...product, verified: true })
const unverified = (product: Product): Product => ({ ...product, verified: false })
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const render = (offer: Service['offer'], products: Product[]) =>
  renderToStaticMarkup(<Offer offer={offer} products={products} cta={response.motion.cta} />)

describe('요금 표시 규칙', () => {
  it('확정된 상품은 부가세를 포함한 금액과 공급가, 세액, 주기를 낸다', () => {
    expect(priceView(verified(triage))).toEqual({
      kind: 'amount',
      total: 2178000,
      supply: 1980000,
      tax: 198000,
      cycle: 'once',
    })
    expect(priceView(verified(monthly))).toMatchObject({ total: 6600000, cycle: 'month' })
  })

  it('확인 전인 상품은 금액을 내지 않는다', () => {
    expect(priceView(unverified(triage))).toEqual({ kind: 'quote' })
  })

  it('문구에 "확인 필요"가 남아 있으면 verified여도 금액을 내지 않는다', () => {
    expect(priceView({ ...verified(triage), scope: `제공 기간 ${UNVERIFIED}` })).toEqual({ kind: 'quote' })
    expect(priceView({ ...verified(triage), includes: [UNVERIFIED] })).toEqual({ kind: 'quote' })
    // 관리자용 메모는 화면에 나오지 않으므로 보지 않는다.
    expect(priceView({ ...verified(triage), memo: `${UNVERIFIED}: 메모` }).kind).toBe('amount')
  })

  it('금액은 세 자리마다 쉼표를 찍는다', () => {
    expect(formatWon(0)).toBe('0원')
    expect(formatWon(999)).toBe('999원')
    expect(formatWon(1000)).toBe('1,000원')
    expect(formatWon(1089000)).toBe('1,089,000원')
    expect(formatWon(39600000)).toBe('39,600,000원')
  })

  it('"확인 필요"가 든 문구는 보여주지 않는다', () => {
    expect(shown('상담 뒤 견적서를 드립니다.')).toBe('상담 뒤 견적서를 드립니다.')
    expect(shown(UNVERIFIED)).toBeNull()
    expect(shown(`정가 ${UNVERIFIED}`)).toBeNull()
    expect(shown(undefined)).toBeNull()
  })
})

describe('받는 것과 요금 칸', () => {
  it('확정 금액: 부가세 포함 금액과 공급가·부가세를 나누어 적는다', () => {
    const html = render(response.offer, [verified(triage), verified(monthly)])
    const body = text(html)
    expect(body).toContain('2,178,000원 1회 · 부가세 포함')
    expect(body).toContain('공급가 1,980,000원 + 부가세 198,000원')
    expect(body).toContain('6,600,000원 매월 · 부가세 포함')
    expect(body).toContain('공급가 6,000,000원 + 부가세 600,000원')
    expect(html.match(/data-price="amount"/g)).toHaveLength(2)
    expect(html).not.toContain('data-price="quote"')
  })

  it('미확정 금액: 금액을 내보이지 않고 견적 안내로 바꾼다', () => {
    const html = render(response.offer, [unverified(triage), verified(monthly)])
    const body = text(html)
    expect(html.match(/data-price="quote"/g)).toHaveLength(1)
    expect(html.match(/data-price="amount"/g)).toHaveLength(1)
    expect(body).toContain('초동 대응 패스')
    expect(body).not.toContain('1,980,000')
    expect(body).not.toContain('2,178,000')
    expect(body).toContain('6,600,000원')
    // 상품 이름, 포함 내용은 그대로 보여준다.
    for (const item of triage.includes) expect(body).toContain(item)
  })

  it('셋 다 확인 전이면 화면에 금액이 하나도 없다', async () => {
    const products = [triage, monthly, (await getContent('products', 'response-annual'))!].map(unverified)
    const html = render(response.offer, products)
    expect(html.match(/data-price="quote"/g)).toHaveLength(3)
    expect(text(html)).not.toMatch(/\d원/)
    expect(html).not.toContain(UNVERIFIED)
  })

  it('시드 그대로(셋 다 확정)면 세 상품의 금액이 모두 나온다', async () => {
    const products = [triage, monthly, (await getContent('products', 'response-annual'))!]
    const html = render(response.offer, products)
    const body = text(html)
    expect(html.match(/data-price="amount"/g)).toHaveLength(3)
    expect(body).toContain('2,178,000원')
    expect(body).toContain('6,600,000원')
    expect(body).toContain('79,200,000원')
    expect(html).not.toContain(UNVERIFIED)
  })

  it('견적형: 견적 안내와 안내 문구, 신청 버튼을 보여준다', () => {
    const html = render(cert.offer, [])
    const body = text(html)
    expect(body).toContain('견적 안내')
    expect(body).toContain(cert.offer.pricing.note)
    expect(body).not.toMatch(/\d원/)
    expect(html).toMatch(/<a [^>]*href="#apply"/)
  })

  it('정가형인데 읽을 수 있는 상품이 없으면 견적 안내로 보여준다', () => {
    const body = text(render(response.offer, []))
    expect(body).toContain('견적 안내')
    expect(body).not.toMatch(/\d원/)
  })

  it('"확인 필요"가 든 안내 문구는 그리지 않는다', () => {
    const offer: Service['offer'] = {
      ...cert.offer,
      note: `일정은 ${UNVERIFIED}`,
      pricing: { kind: 'quote', note: UNVERIFIED, pending: `정가 ${UNVERIFIED}` },
    }
    const html = render(offer, [])
    expect(html).not.toContain(UNVERIFIED)
    expect(text(html)).toContain('견적 안내')
  })

  it('받는 것을 모두 적는다', () => {
    const body = text(render(cert.offer, []))
    for (const item of cert.offer.deliverables) {
      expect(body).toContain(item.title)
      expect(body).toContain(item.body)
    }
    expect(body).toContain(cert.offer.note!)
  })
})
