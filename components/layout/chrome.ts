// 공통 틀(헤더, 긴급 접수 바, 하단)이 쓰는 값을 콘텐츠에서 골라 묶는다.
// 서버(app/layout.tsx)에서 만들어 props로 내린다. 헤더와 긴급 접수 바는 클라이언트 부품이라 이 값만 받는다.
//
// - 메뉴와 하단의 서비스 목록은 services 문서를 order 순서 그대로 쓴다. 서비스를 더하면 따라 나온다.
// - 확인되지 않은 값("확인 필요")은 화면에 내보이지 않는다. 사업자 정보는 확인된 칸만 싣는다.

import { isUnverified } from '@/content/schema'
import type { Service, Site } from '@/content/schema'

/** 콘텐츠에 없는 화면 글자. 어느 사이트 문서에서나 같은 이름표만 둔다. */
export const LAYOUT_COPY = {
  skip: '본문으로 건너뛰기',
  /** 하단 링크 묶음의 이름 앞에 붙여 헤더 메뉴와 구별한다(화면 낭독기) */
  footerNav: '하단',
  business: {
    title: '사업자 정보',
    fields: {
      operator: '상호',
      representative: '대표자',
      registrationNumber: '사업자등록번호',
      mailOrderNumber: '통신판매업 신고번호',
      address: '주소',
      phone: '전화',
      email: '이메일',
      privacyOfficer: '개인정보 보호책임자',
    } satisfies Record<keyof Site['business'], string>,
  },
} as const

/** 사업자 정보를 화면에 놓는 순서 */
const BUSINESS_ORDER = Object.keys(LAYOUT_COPY.business.fields) as (keyof Site['business'])[]

export interface ChromeLink {
  label: string
  href: string
}

export interface ChromeService {
  id: string
  name: string
  /** 서비스 화면 주소 */
  href: string
}

export interface HeaderModel {
  brand: string
  /** 서비스 메뉴의 이름 */
  navLabel: string
  services: ChromeService[]
  /** 신청 버튼. 서비스 화면에서는 같은 문구로 그 화면의 신청 칸에 간다(nav.ts의 applyHref) */
  apply: ChromeLink
}

export interface EmergencyModel {
  label: string
  title: string
  /** 넓은 화면에서만 보이는 나머지 문장 */
  text: string | null
  action: ChromeLink
}

export interface BusinessFact {
  key: keyof Site['business']
  label: string
  value: string
}

export interface FooterModel {
  brand: string
  summary: string | null
  /** 서비스 묶음이 맨 앞, 그 뒤에 콘텐츠의 묶음(문서, 약관) */
  groups: { title: string; links: ChromeLink[] }[]
  /** 확인된 칸만. 비어 있으면 사업자 정보 묶음을 그리지 않는다 */
  business: BusinessFact[]
  notes: string[]
  copyright: string
}

export interface ChromeModel {
  header: HeaderModel
  emergency: EmergencyModel
  footer: FooterModel
}

function shown(value: string): string | null {
  return isUnverified(value) ? null : value
}

function required(value: string, where: string): string {
  if (isUnverified(value)) throw new Error(`공통 틀: ${where} 값이 아직 "확인 필요"입니다.`)
  return value
}

const linkShown = (link: ChromeLink) => !isUnverified(link.label)

/**
 * 사업자 정보에서 확인된 칸만 고른다. 전부 미확인이면 빈 배열이다.
 * 법정 표기가 빠진 채로 전환되는 것을 막는 검사는 여기서 하지 않는다(S5-1).
 */
export function businessFacts(business: Site['business']): BusinessFact[] {
  return BUSINESS_ORDER.filter((key) => !isUnverified(business[key])).map((key) => ({
    key,
    label: LAYOUT_COPY.business.fields[key],
    value: business[key],
  }))
}

export function buildChromeModel(site: Site, services: Service[]): ChromeModel {
  const brand = required(site.brand.name, 'brand.name')
  const navLabel = required(site.nav.label, 'nav.label')
  const menu: ChromeService[] = services
    .filter((service) => !isUnverified(service.name))
    .map((service) => ({ id: service.id, name: service.name, href: `/${service.id}` }))

  const groups = [
    { title: navLabel, links: menu.map((service) => ({ label: service.name, href: service.href })) },
    ...site.footer.groups
      .filter((group) => !isUnverified(group.title))
      .map((group) => ({ title: group.title, links: group.links.filter(linkShown) })),
  ].filter((group) => group.links.length > 0)

  return {
    header: {
      brand,
      navLabel,
      services: menu,
      apply: { label: required(site.nav.cta.label, 'nav.cta.label'), href: site.nav.cta.href },
    },
    emergency: {
      label: required(site.emergencyBar.label, 'emergencyBar.label'),
      title: required(site.emergencyBar.title, 'emergencyBar.title'),
      text: shown(site.emergencyBar.text),
      action: {
        label: required(site.emergencyBar.cta.label, 'emergencyBar.cta.label'),
        href: site.emergencyBar.cta.href,
      },
    },
    footer: {
      brand,
      summary: shown(site.footer.summary),
      groups,
      business: businessFacts(site.business),
      notes: site.footer.notes.filter((note) => !isUnverified(note)),
      copyright: required(site.footer.copyright, 'footer.copyright'),
    },
  }
}
