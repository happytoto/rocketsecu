// 요금 표시 규칙. 금액은 products 문서에만 있고, 확인되지 않은 금액은 화면에 내보이지 않는다.

import { isUnverified, priceTotal } from '@/content/schema'
import type { BillingCycle, Product } from '@/content/schema'

export type PriceView =
  /** 확정된 금액. total은 부가세를 포함한 결제 금액이다. */
  | { kind: 'amount'; total: number; supply: number; tax: number; cycle: BillingCycle }
  /** 금액을 보여줄 수 없다. 견적 안내로 바꾼다. */
  | { kind: 'quote' }

/** 상품의 문구 가운데 "확인 필요"가 든 것이 있는지 */
function hasUnverifiedText(product: Product): boolean {
  return [product.name, product.summary, product.prepare, product.scope, ...product.includes].some(isUnverified)
}

/**
 * 상품의 금액을 어떻게 보여줄지 정한다.
 * `verified`가 false이거나 문구에 "확인 필요"가 남아 있으면 금액을 내보이지 않는다.
 */
export function priceView(product: Product): PriceView {
  if (!product.verified || hasUnverifiedText(product)) return { kind: 'quote' }
  return {
    kind: 'amount',
    total: priceTotal(product.price),
    supply: product.price.supply,
    tax: product.price.tax,
    cycle: product.cycle,
  }
}

/** 1089000 → "1,089,000원" */
export function formatWon(amount: number): string {
  return `${String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}원`
}

/** "확인 필요"가 든 문구는 화면에 내보이지 않는다. */
export function shown(text: string | undefined): string | null {
  return text === undefined || isUnverified(text) ? null : text
}
