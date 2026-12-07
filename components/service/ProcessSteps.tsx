import { Container } from '@/components/ui/Container'
import { SectionTitle } from '@/components/ui/SectionTitle'
import type { Service } from '@/content/schema'
import styles from './service.module.css'

/** 3. 진행 순서. 실제 순서라서 번호를 붙인다. */
export function ProcessSteps({ process }: { process: Service['process'] }) {
  return (
    <section className={styles.section} aria-labelledby="process-title">
      <Container>
        <SectionTitle id="process-title" title={process.title} />
        <ol className={styles.steps}>
          {process.steps.map((step, index) => (
            <li key={step.title} className={styles.step}>
              {/* 순서는 ol이 알린다. 숫자는 눈으로 보는 표시다. */}
              <span className={styles.stepNo} aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className={styles.stepText}>
                <h3 className={styles.stepTitle}>{step.title}</h3>
                <p className={styles.stepBody}>{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  )
}
