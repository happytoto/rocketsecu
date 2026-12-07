import { Container } from '@/components/ui/Container'
import { SectionTitle } from '@/components/ui/SectionTitle'
import type { Service } from '@/content/schema'
import styles from './service.module.css'

/** 2. 이런 상황. 고객이 겪는 문제와 그때 하는 일을 한 줄씩 나란히 적는다. */
export function Situations({ situations }: { situations: Service['situations'] }) {
  return (
    <section className={styles.section} aria-labelledby="situations-title">
      <Container>
        <SectionTitle id="situations-title" title={situations.title} />
        <ul className={styles.rows}>
          {situations.items.map((item) => (
            <li key={item.title} className={styles.row}>
              <h3 className={styles.rowTitle}>{item.title}</h3>
              <p className={styles.rowBody}>{item.body}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}
