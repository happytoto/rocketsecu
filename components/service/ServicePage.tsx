// 서비스 틀. 서비스 콘텐츠 하나로 화면 전체를 그린다(SPEC 4절).
// 칸 순서: 모션, 이런 상황, 진행 순서, 받는 것과 요금, 신청, 선택 칸.
// 서비스마다 다른 것은 전부 콘텐츠에서 온다. 서비스를 더해도 이 파일은 바뀌지 않는다.

import type { Product, Service } from '@/content/schema'
import { ApplySection } from './ApplySection'
import { DeadlineCalculator } from './DeadlineCalculator'
import { Offer } from './Offer'
import { ProcessSteps } from './ProcessSteps'
import { Roles } from './Roles'
import { ServiceHero } from './ServiceHero'
import { Situations } from './Situations'
import styles from './service.module.css'

export interface ServicePageProps {
  service: Service
  /** 요금이 정가형일 때 보여줄 상품. 견적형이면 빈 배열 */
  products: Product[]
}

export function ServicePage({ service, products }: ServicePageProps) {
  const { extra } = service
  return (
    <main className={styles.main} data-service={service.id}>
      <ServiceHero service={service} />
      <Situations situations={service.situations} />
      <ProcessSteps process={service.process} />
      <Offer offer={service.offer} products={products} cta={service.motion.cta} />
      <ApplySection service={service} />
      {extra?.kind === 'deadlineCalculator' ? <DeadlineCalculator extra={extra} /> : null}
      {extra?.kind === 'roles' ? <Roles extra={extra} /> : null}
    </main>
  )
}
