import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EmergencyBar } from '@/components/layout/EmergencyBar'
import { SiteChrome } from '@/components/layout/SiteChrome'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { SiteMain, SkipLink } from '@/components/layout/SiteMain'
import {
  BUSINESS_INFO,
  SERVICES,
  UNKNOWN,
  applyHref,
  isCurrent,
  normalizePath,
  showsEmergencyBar,
} from '@/components/layout/nav'

const location = vi.hoisted(() => ({ pathname: '/' }))
vi.mock('next/navigation', () => ({ usePathname: () => location.pathname }))

const links = (html: string) =>
  [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)].map((match) => [
    match[2].replace(/<[^>]+>/g, ''),
    match[1],
  ])

describe('주소 규칙', () => {
  it('서비스는 명세 순서대로 넷이다', () => {
    expect(SERVICES.map((service) => [service.name, service.href])).toEqual([
      ['보안인증컨설팅', '/cert'],
      ['해킹대응', '/response'],
      ['취약점점검', '/check'],
      ['기술인력', '/talent'],
    ])
  })

  it('경로 끝의 빗금, 쿼리, 해시를 뗀다', () => {
    expect(normalizePath('/')).toBe('/')
    expect(normalizePath('')).toBe('/')
    expect(normalizePath('/cert/')).toBe('/cert')
    expect(normalizePath('/docs/guide?x=1#top')).toBe('/docs/guide')
  })

  it.each(['/', '/cert', '/response', '/check', '/talent', '/talent/', '/docs', '/docs/first-response'])(
    '긴급 접수 바를 두는 공개 화면: %s',
    (pathname) => {
      expect(showsEmergencyBar(pathname)).toBe(true)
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
    expect(showsEmergencyBar(pathname)).toBe(false)
  })

  it('신청은 서비스 화면에서는 그 화면의 신청 칸, 그 밖에서는 첫 화면의 신청 칸으로 간다', () => {
    expect(applyHref('/')).toBe('/#apply')
    expect(applyHref('/cert')).toBe('/cert#apply')
    expect(applyHref('/response/')).toBe('/response#apply')
    expect(applyHref('/docs/guide')).toBe('/#apply')
    expect(applyHref('/terms')).toBe('/#apply')
  })

  it('지금 보는 메뉴를 가려낸다', () => {
    expect(isCurrent('/cert', '/cert')).toBe(true)
    expect(isCurrent('/cert/', '/cert')).toBe(true)
    expect(isCurrent('/certification', '/cert')).toBe(false)
    expect(isCurrent('/', '/cert')).toBe(false)
  })
})

describe('헤더', () => {
  const html = renderToStaticMarkup(<SiteHeader pathname="/check" />)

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
  })

  it('서비스 메뉴는 이름 붙은 nav이고 제목(h1)을 쓰지 않는다', () => {
    expect(html).toContain('<nav')
    expect(html).toContain('aria-label="서비스"')
    expect(html).not.toMatch(/<h1[\s>]/)
  })
})

describe('긴급 접수 바', () => {
  const html = renderToStaticMarkup(<EmergencyBar />)

  it('해킹대응 신청 칸으로 가는 링크 하나를 둔다', () => {
    expect(links(html)).toEqual([['긴급 접수', '/response#apply']])
    expect(html).toContain('aria-label="해킹 사고 긴급 접수"')
  })

  it('응답 시간 같은 확인되지 않은 수치를 적지 않는다', () => {
    expect(html.replace(/<[^>]+>/g, '')).not.toMatch(/\d/)
  })
})

describe('공개 화면에만 긴급 접수 바를 둔다', () => {
  const render = (pathname: string) => {
    location.pathname = pathname
    return renderToStaticMarkup(<SiteChrome />)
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
  const html = renderToStaticMarkup(<SiteFooter />)

  it('서비스 넷과 약관, 개인정보처리방침 링크를 둔다', () => {
    expect(links(html)).toEqual([
      ['보안인증컨설팅', '/cert'],
      ['해킹대응', '/response'],
      ['취약점점검', '/check'],
      ['기술인력', '/talent'],
      ['이용약관', '/terms'],
      ['개인정보처리방침', '/privacy'],
    ])
  })

  it('사업자 정보 여섯 항목은 확인되기 전까지 "확인 필요"다', () => {
    expect(BUSINESS_INFO.map((item) => item.label)).toEqual([
      '상호',
      '대표자',
      '사업자등록번호',
      '통신판매업신고번호',
      '주소',
      '연락처',
    ])
    expect(BUSINESS_INFO.every((item) => item.value === UNKNOWN)).toBe(true)
    expect(html.match(/<dd>확인 필요<\/dd>/g)).toHaveLength(6)
  })

  it('로켓 영상이 AI로 만든 것임을 적는다', () => {
    expect(html).toContain('로켓 영상은 AI로 제작했습니다.')
  })
})

describe('본문 자리', () => {
  it('건너뛰기 링크가 본문 자리를 가리킨다', () => {
    expect(links(renderToStaticMarkup(<SkipLink />))).toEqual([['본문으로 건너뛰기', '#content']])
    expect(renderToStaticMarkup(<SiteMain>본문</SiteMain>)).toMatch(/^<div id="content" tabindex="-1"/)
  })
})
