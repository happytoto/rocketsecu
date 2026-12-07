import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { COLLECTIONS, UNVERIFIED } from '@/content/schema'
import { seed } from '@/content/seed'
import { eachSourceText, publicSourceFiles } from '../../scripts/fonts-lib.mjs'

// 화면 문구의 금지 표현 검사(ralph/PROMPT.md 품질 기준). 시드 문구와 코드에 적힌 문구를 같이 본다.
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

// ── 내부 사정을 적은 문장과 확인 전 자리 표시 ─────────────────

/** 관리자만 보는 칸. 화면에 그리지 않는다(문서의 pending, 상품의 memo). */
const ADMIN_ONLY = /\.pending\[\d+\]$|\.memo$/
const onScreen = all.filter(({ at }) => !ADMIN_ONLY.test(at))
/** 약관과 처리방침의 본문. 정하지 못한 자리를 본문에 적어 둔다. */
const LEGAL_BODIES = ['docs/terms.body', 'docs/privacy.body']

describe('시드 문구: 내부 사정과 확인 전 표시', () => {
  it('만드는 쪽의 사정을 적은 문장이 없다', () => {
    const pattern = /초안입니다|초안이며|통합 사이트용|기존 (?:해킹대응|인력파견) (?:사이트|약관|처리방침)|기존 (?:사이트|랜딩)|편집 기준|가져왔습니다/
    expect(onScreen.filter(({ text }) => pattern.test(text)).map(({ at }) => at)).toEqual([])
  })

  it(`"${UNVERIFIED}"는 값이 통째로 그 표시인 칸, 정가 안내, 약관과 처리방침의 본문에만 있다`, () => {
    const stray = onScreen.filter(
      ({ at, text }) =>
        text.includes(UNVERIFIED) && text !== UNVERIFIED && !LEGAL_BODIES.includes(at) && !at.endsWith('.pricing.pending'),
    )
    expect(stray.map(({ at }) => at)).toEqual([])
  })

  it.each(LEGAL_BODIES)('%s: 정하지 못한 자리는 모두 같은 표기("…은/는 확인 필요입니다.")로 적는다', (at) => {
    const body = all.find((item) => item.at === at)!.text
    const marks = body.split(UNVERIFIED).length - 1
    expect(marks).toBeGreaterThan(0)
    expect(body.match(/[은는] 확인 필요입니다\.(?=\s|$)/g)?.length ?? 0).toBe(marks)
    // 확정 전이라는 안내는 화면의 제목 칸이 한 번 한다. 본문에서 되풀이하지 않는다.
    expect(body).not.toMatch(/초안|확정 전/)
  })
})

// ── 코드에 적힌 문구 ─────────────────────────────────────────

const root = path.resolve(import.meta.dirname, '../..')
/** 방문자 화면의 코드에 적힌 문자열과 JSX 글자. 주석과 관리자 화면은 빠진다. */
const code: Found[] = publicSourceFiles(root).flatMap((file) => {
  const found: Found[] = []
  eachSourceText(file, readFileSync(file, 'utf8'), (text) => {
    if (/[가-힣]/.test(text)) found.push({ at: path.relative(root, file), text: text.replace(/\s+/g, ' ').trim() })
  })
  return found
})

function codeHits(pattern: RegExp): string[] {
  return code.filter(({ text }) => pattern.test(text)).map(({ at, text }) => `${at}: ${text.slice(0, 60)}`)
}

describe('코드에 적힌 문구', () => {
  it('검사할 문구가 있다', () => {
    expect(code.length).toBeGreaterThan(150)
    expect(code.some(({ at }) => at === path.join('components', 'forms', 'copy.ts'))).toBe(true)
    expect(code.some(({ at }) => at.startsWith(path.join('app', 'admin') + path.sep))).toBe(false)
  })

  it.each([
    ['옛 브랜드 표기', /로켓\s?보안|Rocket Security/i],
    ['상투어', /혁신적|차별화|원스톱|원 스톱|최고의|최적의|극대화|선도하는|토탈|올인원/],
    ['번역체', /을 통해|를 통해|에 있어서|함으로써|로 인해|에 대하여|가지고 있습니다|할 수 있도록 합니다/],
    // 코드 문자열에는 CSS 변수(--이름)와 마크다운 견본이 있어 줄표 글자만 본다.
    ['줄표 장식', /[—–―]/],
    ['이모지와 장식 기호', /\p{Emoji_Presentation}|[\u2190-\u21FF\u25A0-\u25FF\u2600-\u27BF\uFE0F]/u],
    ['챗봇 말투', /물론입니다|도움이 되셨|궁금한 점이 있으시면|안녕하세요/],
    ['만드는 쪽의 사정', /초안입니다|통합 사이트용|준비 중입니다|곧 제공|개발 중/],
    ['확인되지 않은 약속', /48시간|15분 (?:안|내|이내)|당일|무상|하루 안에|1주 안에|다음 주 월요일/],
    ['실적을 내세우는 표현', /인증 (?:획득|보유)|국내 1위|업계 최초|고객사 \d|누적 \d|만족도/],
  ])('%s가 없다', (_name, pattern) => {
    expect(codeHits(pattern)).toEqual([])
  })

  it(`"${UNVERIFIED}"는 그 표시를 정한 상수와, 확인 전 값을 막는 오류 문구에만 있다`, () => {
    const allowed = [path.join('content', 'schema.ts'), path.join('components', 'home', 'model.ts'), path.join('components', 'layout', 'chrome.ts')]
    expect(code.filter(({ at, text }) => text.includes(UNVERIFIED) && !allowed.includes(at)).map(({ at }) => at)).toEqual([])
  })
})
