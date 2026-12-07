import { Button } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { Label } from '@/components/ui/Label'
import type { Service } from '@/content/schema'
import { ModulePoster } from './ModulePoster'
import styles from './service.module.css'

/** 1. 모션 칸. 지금은 모듈을 확대한 정지 그림, 한 줄 제목, 신청 버튼이다. */
export function ServiceHero({ service }: { service: Service }) {
  // 긴급 접수 양식을 쓰는 서비스의 신청 버튼에만 --alert를 쓴다.
  const emergency = service.apply.forms.some((form) => form.kind === 'emergency')
  return (
    <section className={styles.hero} aria-labelledby="service-title">
      <Container className={styles.heroGrid}>
        <div className={styles.heroText}>
          <Label as="p" leader tone="blue">
            {service.name}
          </Label>
          <h1 id="service-title" className={styles.heroTitle}>
            {service.motion.title}
          </h1>
          <p className={styles.heroLead}>{service.summary}</p>
          <div className={styles.heroActions}>
            <Button href={service.motion.cta.href} size="lg" variant={emergency ? 'alert' : 'primary'}>
              {service.motion.cta.label}
            </Button>
          </div>
        </div>
        <ModulePoster
          module={service.module}
          alt={service.motion.posterAlt}
          labels={service.motion.labels}
          className={styles.heroPoster}
        />
      </Container>
    </section>
  )
}
