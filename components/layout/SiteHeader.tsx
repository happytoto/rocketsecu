import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { APPLY_LABEL, BRAND, SERVICES, applyHref, isCurrent } from './nav'
import styles from './SiteHeader.module.css'

/**
 * 헤더: 로고 글자, 서비스 넷, 신청.
 * 서비스 주소가 아직 없는 동안에는 미리 받기를 끈다(없는 주소를 미리 받으면 404가 콘솔에 남는다).
 */
export function SiteHeader({ pathname }: { pathname: string }) {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand}>
          {BRAND.name}
        </Link>
        <nav className={styles.nav} aria-label="서비스">
          <ul className={styles.list}>
            {SERVICES.map((service) => (
              <li key={service.id}>
                <Link
                  href={service.href}
                  prefetch={false}
                  className={styles.link}
                  aria-current={isCurrent(pathname, service.href) ? 'page' : undefined}
                >
                  {service.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Button href={applyHref(pathname)} prefetch={false} size="sm" className={styles.apply}>
          {APPLY_LABEL}
        </Button>
      </div>
    </header>
  )
}
