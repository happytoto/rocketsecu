// 서비스 틀이 쓰는 짧은 화면 글자. 서비스마다 다른 문구는 전부 콘텐츠(services, products)에서 읽는다.
// 여기에는 어느 서비스에나 똑같이 붙는 이름표만 둔다.

import type { BillingCycle } from '@/content/schema'

export const SERVICE_COPY = {
  /** 요금 칸의 작은 제목 */
  pricing: '요금',
  /** 금액을 보여줄 수 없을 때 금액 자리에 적는 말 */
  quote: '견적 안내',
  vatIncluded: '부가세 포함',
  supply: '공급가',
  vat: '부가세',
  includes: '포함',
  prepare: '준비',
  scope: '범위',
  cycle: { once: '1회', month: '매월', year: '매년' } satisfies Record<BillingCycle, string>,
  /** 신고 기한 계산기 */
  deadline: {
    kst: '한국 시각',
    due: '신고 기한',
    left: '남은 시간',
    overdue: '기한이 지났습니다',
    hoursUnit: '시간',
    basis: '근거',
    invalid: '날짜와 시각을 다시 확인해 주세요.',
  },
} as const
