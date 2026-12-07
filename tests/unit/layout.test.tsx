import { readFileSync } from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import RootLayout, { generateMetadata } from '@/app/layout'
import { EmergencyBar } from '@/components/layout/EmergencyBar'
import { SiteChrome } from '@/components/layout/SiteChrome'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { SiteMain, SkipLink } from '@/components/layout/SiteMain'
import { LAYOUT_COPY, buildChromeModel, businessFacts } from '@/components/layout/chrome'
import type { ChromeModel } from '@/components/layout/chrome'
import { applyHref, isCurrent, normalizePath, showsEmergencyBar } from '@/components/layout/nav'
import { UNVERIFIED, type Service, type Site } from '@/content/schema'
import { getContent, listContent } from '@/lib/content'

const root = path.resolve(import.meta.dirname, '../..')

const location = vi.hoisted(() => ({ pathname: '/' }))
vi.mock('next/navigation', () => ({ usePathname: () => location.pathname }))

const text = (html: string) => html.replace(/<[^>]+>/g, '')

const links = (html: string) =>
  [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)].map((match) => [text(match[2]), match[1]])

let site: Site
let services: Service[]
let chrome: ChromeModel

beforeAll(async () => {
  const found = await getContent('site', 'main')
  if (!found) throw new Error('site/main이 없습니다')
  site = found
  services = await listContent('services')
  chrome = buildChromeModel(site, services)
})

/** 사업자 정보의 몇 칸만 확인된 값으로 바꾼 사이트 문서 */
function withBusiness(values: Partial<Site['business']>): Site {
  const draft = structuredClone(site)
  Object.assign(draft.business, values)
  return draft
}

/** 시드에 없는 다섯 번째 서비스. 메뉴가 콘텐츠를 따라가는지 볼 때 쓴다. */
function extraService(order: number): Service {
  const draft = structuredClone(services[0])
  draft.id = 'training'
  draft.name = '보안교육'
  draft.order = order
  return draft
}

describe('주소 규칙', () => {
  const menu = [{ href: '/cert' }, { href: '/response' }, { href: '/check' }, { href: '/talent' }]

  it('경로 끝의 빗금, 쿼리, 해시를 뗀다', () => {
    expect(normalizePath('/')).toBe('/')
    expect(normalizePath('')).toBe('/')
    expect(normalizePath('/cert/')).toBe('/cert')
    expect(normalizePath('/docs/guide?x=1#top')).toBe('/docs/guide')
  })

  it.each(['/', '/cert', '/response', '/check', '/talent', '/talent/', '/docs', '/docs/first-response'])(
    '긴급 접수 바를 두는 공개 화면: %s',
    (pathname) => {
      expect(showsEmergencyBar(pathname, menu)).toBe(true)
    },
  )

  it.each([
    '/admin',
    '/admin/content',
    '/pay',
    '/pay/done',
    '/pay/fail',
    '/track',
    '/terms',
    '/privacy',
    '/dev/ui',
    '/docsx',
    '/certification',
    '/cert/extra',
  ])('긴급 접수 바를 두지 않는 화면: %s', (pathname) => {
    expect(showsEmergencyBar(pathname, menu)).toBe(false)
  })

  it('서비스 화면인지는 넘겨받은 목록으로 가린다(목록에 더하면 그 주소도 공개 화면이다)', () => {
    expect(showsEmergencyBar('/training', menu)).toBe(false)
    expect(showsEmergencyBar('/training', [...menu, { href: '/training' }])).toBe(true)
    expect(applyHref('/training', [...menu, { href: '/training' }], '/#apply')).toBe('/training#apply')
  })

  it('신청은 서비스 화면에서는 그 화면의 신청 칸, 그 밖에서는 콘텐츠가 정한 곳으로 간다', () => {
    expect(applyHref('/', menu, '/#apply')).toBe('/#apply')
    expect(applyHref('/cert', menu, '/#apply')).toBe('/cert#apply')
    expect(applyHref('/response/', menu, '/#apply')).toBe('/response#apply')
    expect(applyHref('/docs/guide', menu, '/#apply')).toBe('/#apply')
    expect(applyHref('/terms', menu, '/#apply')).toBe('/#apply')
  })

  it('지금 보는 메뉴를 가려낸다', () => {
    expect(isCurrent('/cert', '/cert')).toBe(true)
    expect(isCurrent('/cert/', '/cert')).toBe(true)
    expect(isCurrent('/certification', '/cert')).toBe(false)
    expect(isCurrent('/', '/cert')).toBe(false)
  })
})

describe('공통 틀이 쓰는 값은 콘텐츠에서 온다', () => {
  it('메뉴는 services 문서를 order 순서 그대로 쓴다', () => {
    expect(chrome.header.services).toEqual(
      services.map((service) => ({ id: service.id, name: service.name, href: `/${service.id}` })),
    )
    expect(chrome.header.services.map((service) => service.href)).toEqual(['/cert', '/response', '/check', '/talent'])
    expect(chrome.header.brand).toBe(site.brand.name)
    expect(chrome.header.navLabel).toBe(site.nav.label)
    expect(chrome.header.apply).toEqual(site.nav.cta)
  })

  it('서비스를 하나 더하면 메뉴와 하단 서비스 묶음에 order 자리에 나온다', () => {
    // 시드의 order는 1~4다. 0이면 맨 앞, 5면 맨 뒤다. lib/content의 listContent가 order 순서로 준다.
    const last = buildChromeModel(site, [...services, extraService(5)].sort((a, b) => a.order - b.order))
    expect(last.header.services.map((service) => service.name)).toEqual([
      '보안인증컨설팅',
      '해킹대응',
      '취약점점검',
      '기술인력',
      '보안교육',
    ])
    const added = [...services, extraService(0)].sort((a, b) => a.order - b.order)
    const model = buildChromeModel(site, added)
    expect(model.header.services.map((service) => service.name)).toEqual([
      '보안교육',
      '보안인증컨설팅',
      '해킹대응',
      '취약점점검',
      '기술인력',
    ])
    expect(model.footer.groups[0].links).toEqual(
      model.header.services.map((service) => ({ label: service.name, href: service.href })),
    )
    const html = renderToStaticMarkup(<SiteHeader header={model.header} pathname="/training" />)
    expect(links(html)).toContainEqual(['보안교육', '/training'])
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*>보안교육<\/a>/)
    expect(links(html).at(-1)).toEqual([site.nav.cta.label, '/training#apply'])
  })

  it('긴급 접수 바와 하단 문구가 site 문서의 값이다', () => {
    expect(chrome.emergency).toEqual({
      label: site.emergencyBar.label,
      title: site.emergencyBar.title,
      text: site.emergencyBar.text,
      action: site.emergencyBar.cta,
    })
    expect(chrome.footer.summary).toBe(site.footer.summary)
    expect(chrome.footer.notes).toEqual(site.footer.notes)
    expect(chrome.footer.copyright).toBe(site.footer.copyright)
    expect(chrome.footer.groups.map((group) => group.title)).toEqual([
      site.nav.label,
      ...site.footer.groups.map((group) => group.title),
    ])
  })

  it('확인되지 않은 보조 문구는 비우고, 없으면 안 되는 문구는 오류로 알린다', () => {
    const draft = structuredClone(site)
    draft.emergencyBar.text = UNVERIFIED
    draft.footer.summary = `${UNVERIFIED}: 소개`
    draft.footer.notes = [UNVERIFIED, '남는 줄']
    draft.footer.groups[0].links[0].label = UNVERIFIED
    const model = buildChromeModel(draft, services)
    expect(model.emergency.text).toBeNull()
    expect(model.footer.summary).toBeNull()
    expect(model.footer.notes).toEqual(['남는 줄'])
    expect(model.footer.groups[1].links).toEqual(site.footer.groups[0].links.slice(1))
    expect(JSON.stringify(model)).not.toContain(UNVERIFIED)

    draft.brand.name = UNVERIFIED
    expect(() => buildChromeModel(draft, services)).toThrow(/brand\.name/)
  })

  it('옛 상수 파일의 문구가 남아 있지 않다: nav.ts에는 주소 규칙만 있다', () => {
    const source = readFileSync(path.join(root, 'components/layout/nav.ts'), 'utf8')
    const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    expect(code).not.toMatch(/[가-힣]/)
    expect(code).not.toMatch(/\/(?:cert|response|check|talent)\b/)
  })
})

describe('헤더', () => {
  let html = ''

  beforeAll(() => {
    html = renderToStaticMarkup(<SiteHeader header={chrome.header} pathname="/check" />)
  })

  it('로고 글자, 서비스 넷, 신청 순서로 링크를 둔다', () => {
    expect(links(html)).toEqual([
      ['로켓시큐', '/'],
      ['보안인증컨설팅', '/cert'],
      ['해킹대응', '/response'],
      ['취약점점검', '/check'],
      ['기술인력', '/talent'],
      ['신청', '/check#apply'],
    ])
  })

  it('지금 보는 서비스 하나에만 aria-current를 붙인다', () => {
    expect(html.match(/aria-current="page"/g)).toHaveLength(1)
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*>취약점점검<\/a>/)
    // 서비스 화면이 아니면 어느 메뉴에도 붙지 않는다.
    for (const pathname of ['/', '/docs', '/docs/ransomware', '/terms', '/no-such-page']) {
      expect(renderToStaticMarkup(<SiteHeader header={chrome.header} pathname={pathname} />)).not.toContain('aria-current')
    }
  })

  it('서비스 메뉴는 이름 붙은 nav이고 제목(h1)을 쓰지 않는다', () => {
    expect(html).toContain('<nav')
    expect(html).toContain(`aria-label="${site.nav.label}"`)
    expect(html).not.toMatch(/<h1[\s>]/)
  })

  it('없는 주소로 가는 링크가 없으니 미리 받기를 끄지 않는다', () => {
    for (const file of ['SiteHeader.tsx', 'SiteFooter.tsx', 'EmergencyBar.tsx']) {
      expect(readFileSync(path.join(root, 'components/layout', file), 'utf8'), file).not.toContain('prefetch')
    }
  })

  it('바탕이 불투명하다: 뒤로 지나가는 본문이 비치지 않게 반투명 바탕과 흐림을 쓰지 않는다', () => {
    const css = readFileSync(path.join(root, 'components/layout/SiteHeader.module.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const header = /\.header\s*\{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(header).toMatch(/background:\s*var\(--bg\);/)
    expect(css).not.toContain('backdrop-filter')
    expect(css).not.toContain('--bg-veil')
  })
})

describe('긴급 접수 바', () => {
  let html = ''

  beforeAll(() => {
    html = renderToStaticMarkup(<EmergencyBar emergency={chrome.emergency} />)
  })

  it('해킹대응 신청 칸으로 가는 링크 하나를 둔다', () => {
    expect(links(html)).toEqual([['긴급 접수', '/response#apply']])
    expect(html).toContain(`aria-label="${site.emergencyBar.label}"`)
    expect(text(html)).toContain(site.emergencyBar.title)
    expect(text(html)).toContain(site.emergencyBar.text)
  })

  it('응답 시간 같은 확인되지 않은 수치를 적지 않는다', () => {
    expect(text(html)).not.toMatch(/\d/)
  })
})

describe('공개 화면에만 긴급 접수 바를 둔다', () => {
  const render = (pathname: string) => {
    location.pathname = pathname
    return renderToStaticMarkup(<SiteChrome header={chrome.header} emergency={chrome.emergency} />)
  }

  beforeEach(() => {
    location.pathname = '/'
  })

  it.each(['/', '/response', '/docs/first-response'])('%s: 바와 헤더', (pathname) => {
    const html = render(pathname)
    expect(html).toContain('긴급 접수')
    expect(html.indexOf('<aside')).toBeLessThan(html.indexOf('<header'))
  })

  it.each(['/admin', '/pay', '/pay/done', '/terms', '/privacy', '/track', '/dev/ui'])('%s: 헤더만', (pathname) => {
    const html = render(pathname)
    expect(html).not.toContain('<aside')
    expect(html).not.toContain('긴급 접수')
    expect(html).toContain('<header')
  })
})

describe('하단', () => {
  let html = ''

  beforeAll(() => {
    html = renderToStaticMarkup(<SiteFooter footer={chrome.footer} />)
  })

  it('서비스 넷, 문서 목록, 약관, 개인정보처리방침 링크를 둔다', () => {
    expect(links(html)).toEqual([
      ['보안인증컨설팅', '/cert'],
      ['해킹대응', '/response'],
      ['취약점점검', '/check'],
      ['기술인력', '/talent'],
      ['문서', '/docs'],
      ['이용약관', '/terms'],
      ['개인정보처리방침', '/privacy'],
    ])
  })

  it('링크 묶음마다 이름이 있고 헤더 메뉴와 겹치지 않는다', () => {
    const names = [...html.matchAll(/<nav aria-label="([^"]+)"/g)].map((match) => match[1])
    expect(names).toEqual(['하단 서비스', '하단 안내'])
  })

  it('로켓 영상이 AI로 만든 것임을 적고, 소개와 저작권 표기를 콘텐츠 값으로 싣는다', () => {
    expect(html).toContain('로켓 영상은 AI로 만들었습니다.')
    expect(html).toContain(site.footer.summary)
    expect(html).toContain(site.footer.copyright)
  })
})

describe('사업자 정보: 확인되지 않은 칸은 내보이지 않는다', () => {
  const render = (draft: Site) => renderToStaticMarkup(<SiteFooter footer={buildChromeModel(draft, services).footer} />)

  it('전부 미확인이면 묶음 전체를 그리지 않는다(빈 제목도 남기지 않는다)', () => {
    expect(Object.values(site.business).every((value) => value === UNVERIFIED)).toBe(true)
    expect(businessFacts(site.business)).toEqual([])
    const html = render(site)
    expect(html).not.toContain(LAYOUT_COPY.business.title)
    expect(html).not.toMatch(/<dl|<dt|<dd/)
    expect(html).not.toMatch(/<h2/)
    for (const label of Object.values(LAYOUT_COPY.business.fields)) expect(html, label).not.toContain(label)
    expect(html).not.toContain(UNVERIFIED)
  })

  it('확인된 값이 생기면 그 칸만 나온다', () => {
    const draft = withBusiness({ operator: '주식회사 시험', phone: '02-0000-0000' })
    expect(businessFacts(draft.business)).toEqual([
      { key: 'operator', label: '상호', value: '주식회사 시험' },
      { key: 'phone', label: '전화', value: '02-0000-0000' },
    ])
    const html = render(draft)
    expect(html).toContain(`aria-label="${LAYOUT_COPY.business.title}"`)
    expect([...html.matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/g)].map((match) => [match[1], match[2]])).toEqual([
      ['상호', '주식회사 시험'],
      ['전화', '02-0000-0000'],
    ])
    for (const label of ['대표자', '사업자등록번호', '통신판매업 신고번호', '주소', '이메일', '개인정보 보호책임자']) {
      expect(html, label).not.toContain(label)
    }
    expect(html).not.toContain(UNVERIFIED)
  })

  it('"확인 필요"가 섞인 값도 미확인으로 본다', () => {
    const draft = withBusiness({ address: `서울 (${UNVERIFIED})`, representative: '홍길동' })
    expect(businessFacts(draft.business).map((fact) => fact.key)).toEqual(['representative'])
    expect(render(draft)).not.toContain(UNVERIFIED)
  })

  it('전부 확인되면 여덟 칸이 정해진 순서로 나온다', () => {
    const filled = Object.fromEntries(Object.keys(site.business).map((key, index) => [key, `값 ${index + 1}`])) as Site['business']
    expect(businessFacts(filled).map((fact) => fact.label)).toEqual([
      '상호',
      '대표자',
      '사업자등록번호',
      '통신판매업 신고번호',
      '주소',
      '전화',
      '이메일',
      '개인정보 보호책임자',
    ])
    expect(render(withBusiness(filled)).match(/<dt>/g)).toHaveLength(8)
  })
})

describe('본문 자리', () => {
  it('건너뛰기 링크가 본문 자리를 가리킨다', () => {
    expect(links(renderToStaticMarkup(<SkipLink />))).toEqual([['본문으로 건너뛰기', '#content']])
    expect(renderToStaticMarkup(<SiteMain>본문</SiteMain>)).toMatch(/^<div id="content" tabindex="-1"/)
  })
})

describe('레이아웃(서버)', () => {
  it('콘텐츠를 읽어 헤더, 본문, 하단을 그린다. 어느 화면이든 같은 틀이다', async () => {
    location.pathname = '/no-such-page'
    const html = renderToStaticMarkup(await RootLayout({ children: <main>본문</main> }))
    expect(html).toContain('<html lang="ko">')
    const order = ['#content"', '<header', '<main>본문</main>', '<footer'].map((mark) => html.indexOf(mark))
    expect(order.every((index) => index >= 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(links(html).map(([, href]) => href)).toEqual([
      '#content',
      '/',
      '/cert',
      '/response',
      '/check',
      '/talent',
      '/#apply',
      '/cert',
      '/response',
      '/check',
      '/talent',
      '/docs',
      '/terms',
      '/privacy',
    ])
    expect(html).not.toContain(UNVERIFIED)
  })

  it('사이트 이름과 소개를 콘텐츠에서 읽어 메타 정보로 쓴다', async () => {
    expect(await generateMetadata()).toEqual({
      title: { default: site.brand.name, template: `%s | ${site.brand.name}` },
      description: site.brand.description,
    })
  })
})
