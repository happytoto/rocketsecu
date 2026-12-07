import Link from 'next/link'
import { Label } from '@/components/ui/Label'
import { BRAND, BUSINESS_INFO, FOOTER_NOTES, LEGAL_LINKS, SERVICES } from './nav'
import styles from './SiteFooter.module.css'

/** 하단: 서비스와 약관 링크, 사업자 정보. 사업자 정보는 확인되기 전까지 "확인 필요"로 둔다. */
export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.top}>
          <div className={styles.about}>
            <p className={styles.brand}>{BRAND.name}</p>
            <p className={styles.summary}>{BRAND.summary}</p>
          </div>
          <nav aria-label="하단 서비스">
            <Label as="p">서비스</Label>
            <ul className={styles.list}>
              {SERVICES.map((service) => (
                <li key={service.id}>
                  <Link href={service.href} prefetch={false} className={styles.link}>
                    {service.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="약관">
            <Label as="p">약관</Label>
            <ul className={styles.list}>
              {LEGAL_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} prefetch={false} className={styles.link}>
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <section className={styles.business} aria-label="사업자 정보">
          <Label as="h2" className={styles.heading}>
            사업자 정보
          </Label>
          <dl className={styles.facts}>
            {BUSINESS_INFO.map((item) => (
              <div key={item.label} className={styles.fact}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <div className={styles.notes}>
          <p>{FOOTER_NOTES.copyright}</p>
          <p>{FOOTER_NOTES.media}</p>
        </div>
      </div>
    </footer>
  )
}
