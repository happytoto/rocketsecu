// 헤더와 긴급 접수 바가 쓰는 주소 규칙. 문구와 서비스 목록은 여기에 두지 않는다:
// site 콘텐츠와 services 문서에서 읽어 chrome.ts가 묶고, 이 함수들은 그 값을 인자로 받는다.

/** 첫 화면과 서비스 화면의 신청 칸이 이 id를 쓴다. */
export const APPLY_ANCHOR = 'apply'

/** 주소를 가진 것(서비스 메뉴 항목 등) */
interface Routed {
  href: string
}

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
export function showsEmergencyBar(pathname: string, services: readonly Routed[]): boolean {
  const path = normalizePath(pathname)
  if (path === '/') return true
  if (services.some((service) => service.href === path)) return true
  return path === '/docs' || path.startsWith('/docs/')
}

/**
 * 헤더의 신청 버튼이 가는 곳. 서비스 화면에서는 그 화면의 신청 칸,
 * 그 밖에서는 콘텐츠가 정한 곳(첫 화면의 신청 칸).
 */
export function applyHref(pathname: string, services: readonly Routed[], fallback: string): string {
  const path = normalizePath(pathname)
  const service = services.find((item) => item.href === path)
  return service ? `${service.href}#${APPLY_ANCHOR}` : fallback
}
