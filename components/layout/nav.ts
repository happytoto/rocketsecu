// 헤더, 긴급 접수 바, 하단이 쓰는 문구와 주소.
// 지금은 상수로 둔다. site 콘텐츠(getContent('site', 'main'))가 생기면 그쪽 값으로 바꾼다.

export const BRAND = {
  name: '로켓시큐',
  summary: '보안인증컨설팅, 해킹대응, 취약점점검, 기술인력을 한 창구에서 맡습니다.',
} as const

export const SERVICES = [
  { id: 'cert', name: '보안인증컨설팅', href: '/cert' },
  { id: 'response', name: '해킹대응', href: '/response' },
  { id: 'check', name: '취약점점검', href: '/check' },
  { id: 'talent', name: '기술인력', href: '/talent' },
] as const

/** 첫 화면과 서비스 화면의 신청 칸이 이 id를 쓴다. */
export const APPLY_ANCHOR = 'apply'

export const APPLY_LABEL = '신청'

export const EMERGENCY = {
  label: '해킹 사고 긴급 접수',
  title: '해킹 사고가 났다면',
  note: '안전한 기기에서, 회사망 밖 연락처로 접수하세요.',
  action: '긴급 접수',
  href: `/response#${APPLY_ANCHOR}`,
} as const

export const LEGAL_LINKS = [
  { name: '이용약관', href: '/terms' },
  { name: '개인정보처리방침', href: '/privacy' },
] as const

/** 확인하지 못한 값의 표기. */
export const UNKNOWN = '확인 필요'

export const BUSINESS_INFO = [
  { label: '상호', value: UNKNOWN },
  { label: '대표자', value: UNKNOWN },
  { label: '사업자등록번호', value: UNKNOWN },
  { label: '통신판매업신고번호', value: UNKNOWN },
  { label: '주소', value: UNKNOWN },
  { label: '연락처', value: UNKNOWN },
] as const

export const FOOTER_NOTES = {
  media: '로켓 영상은 AI로 제작했습니다.',
  copyright: '© 2026 로켓시큐',
} as const

/** 끝의 빗금과 쿼리, 해시를 뗀 경로. */
export function normalizePath(pathname: string): string {
  const path = pathname.split(/[?#]/)[0].replace(/\/+$/, '')
  return path === '' ? '/' : path
}

/** 지금 보는 화면이 이 메뉴의 주소이거나 그 아래인가. */
export function isCurrent(pathname: string, href: string): boolean {
  const path = normalizePath(pathname)
  return path === href || path.startsWith(`${href}/`)
}

/**
 * 긴급 접수 바는 공개 화면(첫 화면, 서비스, 문서)에만 둔다.
 * 관리자, 결제, 조회, 약관, 처리방침, 견본 화면에는 두지 않는다(SPEC 4절).
 */
export function showsEmergencyBar(pathname: string): boolean {
  const path = normalizePath(pathname)
  if (path === '/') return true
  if (SERVICES.some((service) => service.href === path)) return true
  return path === '/docs' || path.startsWith('/docs/')
}

/** 헤더의 신청 버튼이 가는 곳. 서비스 화면에서는 그 화면의 신청 칸, 그 밖에서는 첫 화면의 신청 칸. */
export function applyHref(pathname: string): string {
  const path = normalizePath(pathname)
  const service = SERVICES.find((item) => item.href === path)
  return `${service ? service.href : '/'}#${APPLY_ANCHOR}`
}
