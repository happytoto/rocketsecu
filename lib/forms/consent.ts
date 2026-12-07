import { isUnverified } from '@/content/schema'
import type { ApplyForm } from '@/content/schema'

export const PRIVACY_HREF = '/privacy'

export interface ConsentRow {
  term: string
  detail: string
}

/**
 * 동의 안내에 보여줄 줄. 보유 기간이 아직 정해지지 않았으면("확인 필요")
 * 기간을 지어내지 않고 처리방침을 따른다고 적는다.
 */
export function consentRows(consent: ApplyForm['consent']): ConsentRow[] {
  return [
    { term: '목적', detail: consent.purpose },
    { term: '항목', detail: consent.items },
    {
      term: '보유 기간',
      detail: isUnverified(consent.retention) ? '개인정보처리방침에 따릅니다' : consent.retention,
    },
  ]
}
