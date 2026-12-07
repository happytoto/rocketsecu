import Link from 'next/link'
import { EMERGENCY } from './nav'
import styles from './EmergencyBar.module.css'

/** 해킹대응 긴급 접수 바. 공개 화면에만 둔다(어디에 둘지는 nav.ts의 showsEmergencyBar). */
export function EmergencyBar() {
  return (
    <aside className={styles.bar} aria-label={EMERGENCY.label}>
      <div className={styles.inner}>
        <p className={styles.text}>
          <span className={styles.dot} aria-hidden="true" />
          <strong className={styles.title}>{EMERGENCY.title}</strong>
          <span className={styles.note}>{EMERGENCY.note}</span>
        </p>
        <Link href={EMERGENCY.href} prefetch={false} className={styles.action}>
          {EMERGENCY.action}
        </Link>
      </div>
    </aside>
  )
}
