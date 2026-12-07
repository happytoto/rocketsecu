import type { Metadata } from 'next'
import { isUnverified, type Doc, type DocCategory } from '@/content/schema'

// 문서 화면이 같이 쓰는 주소, 이름, 표시 규칙.

/** 고정 주소를 가진 문서. 이 문서들은 `/docs/<id>`로 열지 않고 고정 주소로 넘긴다. */
export const FIXED_DOC_PATHS: Readonly<Record<string, string>> = {
  terms: '/terms',
  privacy: '/privacy',
}

export function hasFixedPath(id: string): boolean {
  return Object.hasOwn(FIXED_DOC_PATHS, id)
}

/** 문서를 여는 주소는 문서마다 하나다. */
export function docPath(id: string): string {
  return hasFixedPath(id) ? FIXED_DOC_PATHS[id] : `/docs/${id}`
}

/** 목록 화면에 묶어 보여 주는 순서. */
export const CATEGORY_ORDER: readonly DocCategory[] = ['guide', 'notice', 'legal']

export const CATEGORY_LABEL: Readonly<Record<DocCategory, string>> = {
  guide: '가이드',
  notice: '공지',
  legal: '약관과 방침',
}

/** `2026-12-07`을 `2026년 12월 7일`로 적는다. */
export function formatDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  return `${year}년 ${month}월 ${day}일`
}

/**
 * 확정 전 초안인가. 확인할 것이 남았거나 시행일이 정해지지 않은 문서다.
 * `pending`의 내용은 관리자용이라 화면에 그리지 않고, 초안이라는 사실만 알린다.
 */
export function isDraft(doc: Doc): boolean {
  return (doc.pending?.length ?? 0) > 0 || (doc.effectiveDate !== undefined && isUnverified(doc.effectiveDate))
}

/** 시행일. 정해지지 않았으면 null. 확인 전 자리 표시를 화면에 그대로 내지 않는다. */
export function effectiveDate(doc: Doc): string | null {
  return doc.effectiveDate === undefined || isUnverified(doc.effectiveDate) ? null : doc.effectiveDate
}

/** 화면에 내도 되는 요약. 확인 전 자리 표시가 섞여 있으면 내지 않는다. */
export function publicSummary(doc: Doc): string | null {
  return isUnverified(doc.summary) ? null : doc.summary
}

export function docMetadata(doc: Doc): Metadata {
  return {
    title: doc.title,
    description: publicSummary(doc) ?? `로켓시큐 ${doc.title}`,
  }
}
