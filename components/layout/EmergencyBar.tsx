import Link from 'next/link'
import type { EmergencyModel } from './chrome'
import styles from './EmergencyBar.module.css'

/** 해킹대응 긴급 접수 바. 공개 화면에만 둔다(어디에 둘지는 nav.ts의 showsEmergencyBar). 문구는 site 콘텐츠에서 온다. */
export function EmergencyBar({ emergency }: { emergency: EmergencyModel }) {
  return (
    <aside className={styles.bar} aria-label={emergency.label}>
      <div className={styles.inner}>
        <p className={styles.text}>
          <span className={styles.dot} aria-hidden="true" />
          <strong className={styles.title}>{emergency.title}</strong>
          {emergency.text ? <span className={styles.note}>{emergency.text}</span> : null}
        </p>
        <Link href={emergency.action.href} className={styles.action}>
          {emergency.action.label}
        </Link>
      </div>
    </aside>
  )
}
