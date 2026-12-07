import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import type { HeaderModel } from './chrome'
import { applyHref, isCurrent } from './nav'
import styles from './SiteHeader.module.css'

/**
 * 헤더: 로고 글자, 서비스 메뉴, 신청.
 * 메뉴는 services 문서의 순서 그대로다. 지금 보는 서비스에는 aria-current를 붙인다.
 */
export function SiteHeader({ header, pathname }: { header: HeaderModel; pathname: string }) {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand}>
          {header.brand}
        </Link>
        <nav className={styles.nav} aria-label={header.navLabel}>
          <ul className={styles.list}>
            {header.services.map((service) => (
              <li key={service.id}>
                <Link
                  href={service.href}
                  className={styles.link}
                  aria-current={isCurrent(pathname, service.href) ? 'page' : undefined}
                >
                  {service.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Button href={applyHref(pathname, header.services, header.apply.href)} size="sm" className={styles.apply}>
          {header.apply.label}
        </Button>
      </div>
    </header>
  )
}
