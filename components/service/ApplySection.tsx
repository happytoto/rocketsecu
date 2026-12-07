import { ApplyChooser, FormChecklist } from '@/components/forms'
import { Container } from '@/components/ui/Container'
import { SectionTitle } from '@/components/ui/SectionTitle'
import type { Service } from '@/content/schema'
import styles from './service.module.css'

/** 헤더의 신청 버튼과 긴급 접수 바가 이 id로 온다. */
export const APPLY_ID = 'apply'

/** 5. 신청. 어떤 양식을 쓸지는 서비스 콘텐츠가 정한다. */
export function ApplySection({ service }: { service: Service }) {
  const { apply } = service
  return (
    <section id={APPLY_ID} className={styles.section} aria-labelledby="apply-title">
      <Container className={styles.apply}>
        <div className={styles.applyIntro}>
          <SectionTitle id="apply-title" title={apply.title} />
          <p id="apply-lead" className={styles.applyLead}>
            {apply.lead}
          </p>
          {apply.forms.map((form) => (
            <FormChecklist key={form.kind} checklist={form.checklist} />
          ))}
        </div>
        <ApplyChooser forms={apply.forms} source={service.id} labelledBy="apply-title" describedBy="apply-lead" />
      </Container>
    </section>
  )
}
