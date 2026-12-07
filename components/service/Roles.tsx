import { Container } from '@/components/ui/Container'
import { SectionTitle } from '@/components/ui/SectionTitle'
import type { ServiceExtra } from '@/content/schema'
import styles from './service.module.css'

type RolesExtra = Extract<ServiceExtra, { kind: 'roles' }>

/** 선택 칸(기술인력): 직무 네 영역 */
export function Roles({ extra }: { extra: RolesExtra }) {
  return (
    <section className={styles.section} aria-labelledby="extra-title">
      <Container>
        <SectionTitle id="extra-title" title={extra.title} lead={extra.lead} />
        <ul className={styles.roles}>
          {extra.items.map((item) => (
            <li key={item.title} className={styles.role}>
              <h3 className={styles.roleTitle}>{item.title}</h3>
              <p className={styles.roleBody}>{item.body}</p>
              <ul className={styles.skills}>
                {item.skills.map((skill) => (
                  <li key={skill}>{skill}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}
