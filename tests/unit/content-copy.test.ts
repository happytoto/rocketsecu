import { describe, expect, it } from 'vitest'
import { COLLECTIONS } from '@/content/schema'
import { seed } from '@/content/seed'

// 시드 문구의 금지 표현 검사(ralph/PROMPT.md 품질 기준).
// 눈으로 읽는 검수를 대신하지는 않는다. 다시 들어오면 안 되는 것만 막는다.

type Found = { at: string; text: string }

function strings(value: unknown, trail: string): Found[] {
  if (typeof value === 'string') return [{ at: trail, text: value }]
  if (Array.isArray(value)) return value.flatMap((item, index) => strings(item, `${trail}[${index}]`))
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) => strings(item, `${trail}.${key}`))
  }
  return []
}

const all: Found[] = COLLECTIONS.flatMap((collection) =>
  Object.entries(seed[collection]).flatMap(([id, document]) => strings(document, `${collection}/${id}`)),
)

function hits(pattern: RegExp): string[] {
  return all.filter(({ text }) => pattern.test(text)).map(({ at, text }) => `${at}: ${text.slice(0, 60)}`)
}

describe('시드 문구', () => {
  it('검사할 문구가 있다', () => {
    expect(all.length).toBeGreaterThan(300)
  })

  it('옛 브랜드 표기 "로켓보안"이 없다', () => {
    expect(hits(/로켓\s?보안|Rocket Security/i)).toEqual([])
  })

  it.each([
    ['상투어', /혁신적|차별화|원스톱|원 스톱|최고의|최적의|극대화|선도하는|토탈|올인원/],
    ['번역체', /을 통해|를 통해|에 있어서|함으로써|로 인해|에 대하여|가지고 있습니다|할 수 있도록 합니다/],
    ['줄표 장식', /[—–―]|--/],
    // 화살표, 도형, 기호·딩벳 구역과 이모지. 저작권 기호(©)는 문장 부호로 쓰므로 뺀다.
    ['이모지와 장식 기호', /\p{Emoji_Presentation}|[\u2190-\u21FF\u25A0-\u25FF\u2600-\u27BF\uFE0F]/u],
    ['챗봇 말투', /물론입니다|도움이 되셨|궁금한 점이 있으시면|안녕하세요/],
  ])('%s가 없다', (_name, pattern) => {
    expect(hits(pattern)).toEqual([])
  })

  it('기존 랜딩의 예시 수치(2,400명, 5일, 96.8%, 730건)가 없다', () => {
    expect(hits(/2,?400\s?명|96\.8|730\s?건|(?<!\d)5일|평균 매칭|유지율|누적 파견/)).toEqual([])
  })

  it('확인되지 않은 약속(시간, 무상, 당일)이 없다', () => {
    expect(hits(/48시간|15분 (?:안|내|이내)|당일|무상|하루 안에|1주 안에|2주|다음 주 월요일/)).toEqual([])
  })

  it('인증 보유나 실적을 내세우는 표현이 없다', () => {
    expect(hits(/인증 (?:획득|보유)|국내 1위|업계 최초|고객사 \d|누적 \d|만족도/)).toEqual([])
  })
})
